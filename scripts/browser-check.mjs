// Real-browser behaviour check for the playground, with no dependencies:
// starts the preview (or takes a URL), drives Chrome over the DevTools
// protocol and fails on any broken promise unit tests cannot see — springs
// that never paint, a lens that never moves, the inbox filter, text contrast
// at every accent, theme and the smallest type scale, and console/CSP errors.
//   npm run check:browser [-- <url>]      CHROME=/path/to/chrome to override
//   ONLY=spring,lens,inbox,contrast         run some sections (always checks errors)
//   CDP_PORT=9222                           use an already running Chrome (e.g. headed)
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const children = []
const profile = mkdtempSync(join(tmpdir(), 'manaburn-chrome-'))
let cleaned = false
const cleanup = () => {
  if (cleaned) return
  cleaned = true
  for (const child of children) child.kill()
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }) } catch {}
}
process.on('exit', cleanup)

async function waitFor(fn, what, ms = 15000) {
  const end = Date.now() + ms
  for (;;) {
    try {
      const value = await fn()
      if (value) return value
    } catch {}
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(100)
  }
}

let url = process.argv[2]
if (!url) {
  const port = 4300 + Math.floor(Math.random() * 500)
  children.push(spawn(process.execPath, [join(root, 'scripts/serve.mjs')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }))
  url = `http://127.0.0.1:${port}/`
  await waitFor(() => fetch(url).then((r) => r.ok), 'the preview server')
}

// CDP_PORT attaches to a running (for example headed) Chrome instead of launching one.
const cdpPort = Number(process.env.CDP_PORT) || 9500 + Math.floor(Math.random() * 400)
if (!process.env.CDP_PORT) children.push(spawn(process.env.CHROME ?? 'google-chrome', [
  '--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--enable-unsafe-swiftshader', '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' }))
const target = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).find((t) => t.type === 'page'), 'Chrome')
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let id = 0
const pending = new Map()
const problems = []
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data)
  if (m.id) {
    const p = pending.get(m.id)
    pending.delete(m.id)
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
  } else if (m.method === 'Runtime.exceptionThrown') problems.push(`page exception: ${m.params.exceptionDetails.exception?.description}`)
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) problems.push(`console ${m.params.type}: ${JSON.stringify(m.params.args.map((a) => a.value ?? a.description))}`)
  else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`log: ${m.params.entry.text}`)
})
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id
  pending.set(n, { resolve, reject })
  ws.send(JSON.stringify({ id: n, method, params }))
})
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
const results = []
const only = process.env.ONLY?.split(',')
const want = (section) => !only || only.includes(section)
const check = (name, ok, detail) => {
  results.push({ name, ok })
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const center = (sel) => ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
async function click(sel) {
  const [x, y] = await center(sel)
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  await sleep(60)
}
const choose = (name, value) => click(`#controls input[name=${name}][value=${value}] + span`)
const setRange = (name, value) => ev(`(() => { const el = document.querySelector('#controls input[name=${name}]'); el.value = ${value}; el.dispatchEvent(new Event('input', { bubbles: true })) })()`)

await send('Runtime.enable')
await send('Log.enable')
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'prefers-color-scheme', value: 'light' }] })
await send('Page.navigate', { url })
await waitFor(() => ev(`document.readyState === 'complete' && !!document.querySelector('#theme use')`), 'the playground')
await ev(`localStorage.clear()`)
await send('Page.reload')
await waitFor(() => ev(`document.readyState === 'complete' && !!document.querySelector('#theme use')`), 'the playground')
await sleep(800)

// ---- Springs paint frames, and the presets move differently ------------------
// Sample the ink's left inset every frame while it springs to the second tab.
const sampleSegment = `new Promise((done) => {
  const ink = document.querySelector('.mb-segment-ink')
  const width = document.querySelector('[role=tab]').offsetWidth
  const out = []
  const t0 = performance.now()
  const read = () => {
    const m = /inset\\(\\S+ (\\S+)px \\S+ (\\S+)px/.exec(getComputedStyle(ink).clipPath.replace(/\\b0(?=\\s)/g, '0px'))
    out.push(m ? Number(m[2]) : NaN)
    if (performance.now() - t0 < 1600) requestAnimationFrame(read)
    else done({ width, out })
  }
  document.querySelector('#overmind-tab').click()
  requestAnimationFrame(read)
})`
const motion = {}
if (want('spring')) {
for (const preset of ['calm', 'lively', 'bouncy']) {
  await click('#spellbook-tab')
  await choose('spring', preset)
  await sleep(1200)
  const { width, out } = await ev(sampleSegment)
  const frames = out.filter(Number.isFinite)
  const distinct = new Set(frames.map((v) => v.toFixed(1))).size
  const settle = frames.findIndex((v, i) => frames.slice(i).every((w) => Math.abs(w - width) < 1))
  motion[preset] = { distinct, peak: Math.max(...frames) - width, settle, half: frames.findIndex((v) => v >= width / 2) }
  check(`spring ${preset}: the segment paints intermediate frames`, distinct >= 8, `${distinct} distinct positions, peak overshoot ${motion[preset].peak.toFixed(1)}px, settles in ${settle} frames`)
}
check('spring presets differ: Bouncy overshoots, Calm does not', motion.bouncy.peak > 6 && motion.calm.peak < 1, `bouncy +${motion.bouncy.peak.toFixed(1)}px, calm +${motion.calm.peak.toFixed(1)}px`)
check('spring presets differ: Calm is slower to arrive than Lively', motion.calm.half > motion.lively.half, `half-way at frame ${motion.calm.half} vs ${motion.lively.half}`)
await click('#spellbook-tab')
await choose('spring', 'lively')
}

// ---- Lens follows the pointer ------------------------------------------------
if (want('lens')) {
await choose('texture', 'dots')
await choose('pointer', 'lens')
const lensAt = () => ev(`(() => { const r = document.querySelector('.kit-lens').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, getComputedStyle(document.querySelector('.kit-lens')).opacity] })()`)
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 700 })
await sleep(1500)
const first = await lensAt()
for (let i = 1; i <= 10; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200 + i * 60, y: 700 - i * 30 }); await sleep(16) }
const moving = await lensAt()
await sleep(1500)
const rest = await lensAt()
check('lens tracks the pointer', Math.hypot(first[0] - 200, first[1] - 700) < 12 && Math.hypot(rest[0] - 800, rest[1] - 400) < 12 && +rest[2] > 0, `start (${first.slice(0, 2).map(Math.round)}), rest (${rest.slice(0, 2).map(Math.round)}) for pointer (800,400)`)
check('lens springs behind the pointer instead of jumping', Math.hypot(moving[0] - 800, moving[1] - 400) > 20, `mid-move (${moving.slice(0, 2).map(Math.round)})`)
await choose('texture', 'halftone')
}

// ---- Inbox filter ------------------------------------------------------------
if (want('inbox')) {
await click('#overmind-tab')
const inboxState = () => ev(`({ rows: document.querySelectorAll('#rows li').length, checked: document.querySelector('input[name=inbox]:checked').value, values: [...document.querySelectorAll('input[name=inbox]')].map((r) => r.value), empty: !document.querySelector('#inbox-empty').hidden })`)
let s = await inboxState()
check('inbox opens on Needs me with 3 runs', s.rows === 3 && s.checked === 'mine', JSON.stringify(s))
await click('input[name=inbox][value=all] + span')
s = await inboxState()
check('All shows all 6 runs', s.rows === 6 && s.checked === 'all', JSON.stringify(s))
await click('input[name=inbox][value=mine] + span')
s = await inboxState()
check('Needs me returns to 3 runs', s.rows === 3 && s.checked === 'mine', JSON.stringify(s))
for (let i = 0; i < 3; i++) await click('#rows .inbox-action:not(:disabled)')
s = await inboxState()
check('clearing Needs me shows the empty state', s.empty && s.rows === 0, JSON.stringify(s))
await click('#show-all')
s = await inboxState()
check('Show all runs selects All and lists every run', s.rows === 6 && s.checked === 'all' && s.values.join() === 'mine,all', JSON.stringify(s))
await click('input[name=inbox][value=mine] + span')
s = await inboxState()
check('Needs me works again after Show all runs', s.checked === 'mine' && s.empty, JSON.stringify(s))
await click('input[name=inbox][value=all] + span')
}

// ---- Text contrast: every accent, both themes, smallest type scale -----------
// Each visible text run against its nearest opaque background; 3:1 only for
// large text (>= 24px, or >= 18.66px bold); disabled controls are exempt.
const contrastScan = `(() => {
  const parse = (c) => {
    const m = /rgba?\\(([^)]+)\\)/.exec(c) ?? /color\\(srgb ([^)]+)\\)/.exec(c)
    if (!m) return null
    const p = m[1].replace(/\\//, ' ').split(/[\\s,]+/).filter(Boolean).map(Number)
    const scale = c.startsWith('color(') ? 255 : 1
    return [p[0] * scale, p[1] * scale, p[2] * scale, p[3] ?? 1]
  }
  const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const background = (el) => {
    const layers = []
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (c && c[3] > 0) { layers.push(c); if (c[3] === 1) break }
    }
    let base = parse(getComputedStyle(document.documentElement).backgroundColor) ?? [255, 255, 255, 1]
    for (const layer of layers.reverse()) base = over(layer, base)
    return base
  }
  const fails = []
  let checked = 0
  const walker = document.createTreeWalker(document.querySelector('.kit-stage'), NodeFilter.SHOW_TEXT)
  for (let node; (node = walker.nextNode());) {
    const el = node.parentElement
    if (!node.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden=true]')) continue
    if (el.closest('button:disabled, input:disabled + span, fieldset:disabled')) continue
    const css = getComputedStyle(el)
    const bg = background(el)
    const fg = over(parse(css.color), bg)
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    const size = parseFloat(css.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(css.fontWeight) >= 700)
    checked++
    if (ratio < (large ? 3 : 4.5)) fails.push(node.textContent.trim().slice(0, 24) + ' ' + ratio.toFixed(2) + ':1 @' + size.toFixed(1) + 'px')
  }
  return { checked, fails }
})()`
const accents = ['vermilion', 'ultramarine', 'moss', 'ochre', 'plum']
if (want('contrast')) {
await setRange('type', 85)
for (const theme of ['light', 'dark']) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'no-preference' }] })
  for (const accent of accents) {
    await choose('accent', accent)
    await click('#overmind-tab')
    await sleep(150)
    const inboxScan = await ev(contrastScan)
    await click('#spellbook-tab')
    await ev(`(() => { document.querySelector('#q').value = 'teleport'; document.querySelector('#search').requestSubmit() })()`)
    await sleep(150)
    const emptyScan = await ev(contrastScan)
    await ev(`(() => { document.querySelector('#q').value = 'design'; document.querySelector('#search').requestSubmit() })()`)
    await sleep(150)
    const resultScan = await ev(contrastScan)
    const fails = [...inboxScan.fails, ...emptyScan.fails, ...resultScan.fails]
    check(`contrast ${theme} ${accent} at 85% type`, fails.length === 0, `${inboxScan.checked + emptyScan.checked + resultScan.checked} text runs${fails.length ? '; ' + fails.join('; ') : ''}`)
  }
}
}

check('no console, CSP or page errors', problems.length === 0, problems.join(' | '))
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} browser checks passed${failed ? `, ${failed} failed` : ''}`)
ws.close()
cleanup()
process.exit(failed ? 1 : 0)
