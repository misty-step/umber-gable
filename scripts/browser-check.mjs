// Real-browser behaviour check for the playground, with no dependencies.
// Starts the preview (or takes a URL), drives Chrome over the DevTools
// protocol and fails on any promise unit tests cannot see:
//   render   every setting visibly changes the page or field (static frames under reduced motion)
//   motion   springs paint frames and tune differently; lens and ripple follow strength and reach
//   state    compare keeps task state; reload keeps design and theme; live OS theme follows System
//   links    a v2 link and a first-preview link reopen their view and design in a fresh profile
//   fit      1280 and 390 wide, Light and Dark, every view: 0px overflow, 44px targets, extremes
//   contrast every accent preset, both themes: text meets 4.5:1 (3:1 large)
// and always: no console, CSP or page errors.
//   npm run check:browser [-- <url>]   HEADED=1 opens a visible Chrome   ONLY=render,links,…
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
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
async function waitFor(fn, what, ms = 20000) {
  const end = Date.now() + ms
  for (;;) {
    try { const v = await fn(); if (v) return v } catch {}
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
url = url.replace(/#.*$/, '')
const cdpPort = 9500 + Math.floor(Math.random() * 400)
children.push(spawn(process.env.CHROME ?? 'google-chrome', [
  ...(process.env.HEADED ? [] : ['--headless=new']),
  `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1300,1000', 'about:blank',
], { stdio: 'ignore' }))
const { webSocketDebuggerUrl } = await waitFor(async () => (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(), 'Chrome')
const ws = new WebSocket(webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let seq = 0
const pending = new Map()
const problems = []
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data)
  if (m.id) {
    const p = pending.get(m.id)
    pending.delete(m.id)
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result)
    return
  }
  const where = m.sessionId ? sessions.get(m.sessionId) ?? '' : ''
  if (m.method === 'Runtime.exceptionThrown') problems.push(`${where} page exception: ${m.params.exceptionDetails.exception?.description}`)
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) problems.push(`${where} console ${m.params.type}: ${JSON.stringify(m.params.args.map((a) => a.value ?? a.description))}`)
  else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`${where} log: ${m.params.entry.text}`)
})
const sessions = new Map()
const raw = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const n = ++seq
  pending.set(n, { resolve, reject })
  ws.send(JSON.stringify({ id: n, method, params, sessionId }))
})

// A tab in its own browser context (fresh storage) unless `context` is shared.
async function tab(name, { w = 1280, h = 900, dark = false, reduced = false, context } = {}) {
  const browserContextId = context ?? (await raw('Target.createBrowserContext')).browserContextId
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true })
  sessions.set(sessionId, name)
  const send = (method, params) => raw(method, params, sessionId)
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')
  const t = {
    context: browserContextId,
    send,
    async size(width, height) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }) },
    async media(d, r) { await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: r ? 'reduce' : 'no-preference' }] }) },
    async ev(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    },
    async open(hash = '#kit') {
      await send('Page.navigate', { url: url + hash })
      await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('.kp-view')`), 'the playground')
      await sleep(500)
    },
    async click(sel) {
      const [x, y] = await t.ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })()`)
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      await sleep(80)
    },
    async hash() {
      await t.ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
      await sleep(120)
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      return createHash('sha256').update(data).digest('hex').slice(0, 12)
    },
    set: (key, value) => t.ev(`(() => {
      const range = document.getElementById('k-${key}')
      if (range && range.type !== 'color') { range.value = ${JSON.stringify(value)}; range.dispatchEvent(new Event('input', { bubbles: true })); return }
      const color = document.getElementById('k-${key}')
      if (color) { color.value = ${JSON.stringify(value)}; color.dispatchEvent(new Event('input', { bubbles: true })); return }
      const radio = document.querySelector('input[name="k-${key}"][value="${value}"]')
      radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true }))
    })()`),
    go: (view) => t.ev(`document.querySelector('.kp-view[data-view=${view}]').click()`),
    link: () => t.ev(`document.querySelector('.kp-link-out').value`),
  }
  await t.size(w, h)
  await t.media(dark, reduced)
  return t
}

const results = []
const only = process.env.ONLY?.split(',')
const want = (section) => !only || only.includes(section)
const check = (name, ok, detail) => {
  results.push({ name, ok })
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const VIEWS = ['studio', 'advisory', 'spellbook', 'guide', 'inbox', 'run', 'ledger', 'settings', 'components']

// ---- render: every setting changes what is drawn --------------------------------
// Reduced motion freezes the field on one frame, so any pixel change is the setting.
// Motion-only settings are checked under `motion` and must explain why they are off here.
const EXTREME = {
  canvasL: '#FFE4F2', canvasD: '#2A0F24', surfaceL: '#FFFFFF', surfaceD: '#3A1A33', textL: '#000000', textD: '#FFFFFF', accentL: '#0055FF', accentD: '#66FFCC',
  lineL: '#FF0000', lineD: '#FF0000', lineAlphaL: 60, lineAlphaD: 60, displayFace: 'mono', bodyFace: 'serif', metaFace: 'sans',
  displaySize: 160, bodySize: 160, metaSize: 160, displayWeight: 500, bodyWeight: 600, metaWeight: 500, displayLeading: 130, bodyLeading: 200, metaLeading: 200,
  displayTracking: 40, bodyTracking: 40, metaTracking: 80, measure: 40, margin: 200, gap: 200, pad: 48, row: 72, radius: 0, stroke: 3, elevation: 3,
  button: 0, size: 60, texture: 'dots', form: 'contours', cell: 8, dot: 40, count: 2, balance: 100, intensity: 30, calm: 96,
}
const VIEW_FOR = { measure: 'guide', metaLeading: 'guide', bodyWeight: 'guide' }
const MOTION_ONLY = ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach', 'timing', 'stiffness', 'damping']
if (want('render')) {
  for (const dark of [false, true]) {
    const t = await tab(`render-${dark ? 'dark' : 'light'}`, { dark, reduced: true })
    await t.open()
    await t.ev(`document.getElementById('toggle').click()`)
    await t.ev(`document.getElementById('toggle').click()`)
    for (const [key, value] of Object.entries(EXTREME)) {
      if (/[LD]$/.test(key) && key.endsWith(dark ? 'L' : 'D')) continue
      if (dark && !/[LD]$/.test(key)) continue
      await t.ev(`document.getElementById('reset').click()`)
      await t.go(VIEW_FOR[key] ?? 'studio')
      await sleep(150)
      if (key.endsWith('Weight')) await t.set(key.replace('Weight', 'Face'), 'sans')
      const before = await t.hash()
      await t.set(key, value)
      const after = await t.hash()
      const off = await t.ev(`document.querySelector('[data-key=${key}]')?.hasAttribute('data-off')`)
      check(`render ${dark ? 'dark' : 'light'}: ${key} → ${value} changes the page`, before !== after && !off, `${before} → ${after}`)
    }
    // press depth only shows while pressed: its custom property must reach the pill.
    await t.ev(`document.getElementById('reset').click()`)
    await t.set('press', 10)
    const press = await t.ev(`getComputedStyle(document.querySelector('.ms-cta')).getPropertyValue('--mb-press-scale').trim()`)
    check('render: press depth reaches the buttons', press === '0.9', press)
    for (const key of MOTION_ONLY) {
      const why = await t.ev(`document.querySelector('[data-key=${key}] .kc-why')?.textContent ?? ''`)
      check(`reduced motion: ${key} is off with a reason`, /Reduced motion/.test(why), why)
    }
    // Unavailable options say why.
    await t.set('texture', 'off')
    const offWhy = await t.ev(`document.querySelector('[data-key=count] .kc-why').textContent`)
    check('unavailable: field settings explain when the background is off', /background is off/.test(offWhy), offWhy)
    await t.set('texture', 'halftone')
    await t.set('displayFace', 'serif')
    const weightWhy = await t.ev(`({ why: document.querySelector('[data-key=displayWeight] .kc-why').textContent, disabled: [...document.querySelectorAll('input[name=k-displayWeight]')].filter((r) => r.disabled).length })`)
    check('unavailable: Instrument Serif weights it does not ship are disabled with a reason', weightWhy.disabled === 2 && /one weight/.test(weightWhy.why), JSON.stringify(weightWhy))
  }
}

// ---- motion: springs, lens and ripple --------------------------------------------
if (want('motion')) {
  const t = await tab('motion')
  await t.open()
  const sample = `new Promise((done) => {
    const ink = document.querySelector('.ms-seg .mb-segment-ink')
    const frames = []
    const t0 = performance.now()
    const tick = () => {
      frames.push(getComputedStyle(ink).clipPath)
      if (performance.now() - t0 < 1400) requestAnimationFrame(tick)
      else done(frames)
    }
    document.querySelector('.ms-seg button[data-go=advisory]').click()
    requestAnimationFrame(tick)
  })`
  const run = async (stiffness, damping) => {
    await t.go('studio')
    await sleep(300)
    await t.set('stiffness', stiffness)
    await t.set('damping', damping)
    const frames = await t.ev(sample)
    const distinct = new Set(frames).size
    return { distinct, frames }
  }
  const calm = await run(60, 100)
  const bouncy = await run(600, 15)
  check('segment spring paints intermediate frames', calm.distinct > 5, `${calm.distinct} distinct frames`)
  check('stiffness and damping change the motion', calm.frames.join() !== bouncy.frames.join(), `calm ${calm.distinct} vs bouncy ${bouncy.distinct} distinct frames`)
  // CSS lens and ripple (dots texture) take their size and opacity from strength and reach.
  await t.go('studio')
  await t.set('texture', 'dots')
  await t.set('lensReach', 250)
  await t.set('lens', 50)
  await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900, y: 420 })
  await sleep(500)
  const lens = await t.ev(`(() => { const l = document.querySelector('.kit-lens'); const r = l.getBoundingClientRect(); return { w: Math.round(r.width), x: Math.round(r.left + r.width / 2), o: getComputedStyle(l).opacity } })()`)
  check('lens follows the pointer at the tuned reach and strength', lens.w === 800 && Math.abs(lens.x - 900) < 40 && Number(lens.o) > 0.4 && Number(lens.o) <= 0.5, JSON.stringify(lens))
  await t.ev(`document.getElementById('reset').click()`)
  const still = await t.ev(`(async () => { const c = document.querySelector('.mb-field canvas'); return c.classList.contains('ready') })()`)
  check('halftone field renders with WebGL2', still)
  const a = await t.hash()
  await sleep(400)
  const b = await t.hash()
  check('halftone forms move at speed 100%', a !== b)
  await t.set('texture', 'still')
  await sleep(200)
  const c = await t.hash()
  await sleep(400)
  const d = await t.hash()
  check('Still holds one frame', c === d)
  await t.set('texture', 'halftone')
  await t.set('speed', 0)
  await sleep(200)
  const e = await t.hash()
  await sleep(400)
  const f = await t.hash()
  check('speed 0% freezes the forms', e === f)
}

// ---- state: compare, reload, theme -----------------------------------------------
if (want('state')) {
  const t = await tab('state')
  await t.open()
  await t.go('spellbook')
  await t.ev(`(() => { document.querySelector('#q').value = 'design'; document.querySelector('#search').requestSubmit() })()`)
  await t.set('accentL', '#0055ff')
  await t.set('radius', 2)
  const edited = await t.link()
  await t.ev(`document.getElementById('compare').click()`)
  const comparing = await t.ev(`({ accent: getComputedStyle(document.getElementById('stage')).getPropertyValue('--mb-accent').trim(), q: document.getElementById('q').value, rows: document.querySelectorAll('#results li').length, disabled: document.getElementById('k-radius').disabled })`)
  check('compare shows the starting point and keeps the search', /D23F1E/i.test(comparing.accent) && comparing.q === 'design' && comparing.rows > 0 && comparing.disabled, JSON.stringify(comparing))
  await t.ev(`document.getElementById('compare').click()`)
  await t.go('inbox')
  await t.go('spellbook')
  const back = await t.ev(`({ link: document.querySelector('.kp-link-out').value, q: document.getElementById('q').value })`)
  check('edits and task state survive compare and a page change', back.q === 'design' && back.link === edited.replace('view=spellbook', 'view=spellbook'))
  await t.ev(`document.getElementById('theme').click(); document.getElementById('theme').click()`)
  const darkLink = await t.link()
  await t.send('Page.reload')
  await waitFor(() => t.ev(`document.readyState === 'complete' && !!document.querySelector('.kp-view')`), 'reload')
  await sleep(3400)
  const reloaded = await t.ev(`(async () => { await document.fonts.ready; return { link: document.querySelector('.kp-link-out').value, theme: document.documentElement.dataset.mbTheme, view: document.getElementById('stage').dataset.view, fonts: [...document.fonts].filter((f) => f.status === 'loaded').length } })()`)
  check('reload keeps the design, the page, the explicit Dark theme and all seven local faces', /theme=dark/.test(darkLink) && reloaded.link === darkLink && reloaded.theme === 'dark' && reloaded.view === 'spellbook' && reloaded.fonts === 7, JSON.stringify(reloaded))
  await t.ev(`document.getElementById('theme').click()`)
  const bg = () => t.ev(`getComputedStyle(document.documentElement).backgroundColor`)
  await t.media(false, false)
  const light = await bg()
  await t.media(true, false)
  await sleep(200)
  const dark = await bg()
  check('System follows a live OS theme change', light !== dark, `${light} → ${dark}`)
}

// ---- links: fresh sessions reopen the view and design ----------------------------
if (want('links')) {
  const a = await tab('links-author')
  await a.open()
  await a.go('ledger')
  for (const [k, v] of Object.entries({ accentL: '#0055ff', displayFace: 'sans', radius: 4, cell: 6, texture: 'hatch', ripple: 0 })) await a.set(k, v)
  await a.ev(`document.getElementById('ledger-q').value = 'secret query'; document.getElementById('ledger-q').dispatchEvent(new Event('input', { bubbles: true }))`)
  const link = await a.link()
  check('a share link carries no form input', !/secret/.test(link) && /view=ledger/.test(link), link)
  const b = await tab('links-fresh')
  await b.open(link.slice(link.indexOf('#')))
  const replay = await b.ev(`({ link: document.querySelector('.kp-link-out').value, view: document.getElementById('stage').dataset.view, texture: document.querySelector('.mb-field').dataset.mbTexture, hash: location.hash })`)
  check('the link reopens the view and design in a fresh browser', replay.link === link && replay.view === 'ledger' && replay.texture === 'hatch', JSON.stringify(replay))
  const old = await tab('links-old')
  await old.open('#kit?accent=moss&type=120&density=compact&shape=square&press=deep&spring=bouncy&texture=hatch&pointer=ripple&intensity=40')
  const legacy = await old.ev(`(() => { const s = getComputedStyle(document.getElementById('stage')); return { accent: s.getPropertyValue('--mb-accent').trim(), radius: s.getPropertyValue('--mb-pill-radius').trim(), texture: document.querySelector('.mb-field').dataset.mbTexture, size: document.getElementById('k-bodySize').value } })()`)
  check('a first-preview link still opens its design', /4A6A26/i.test(legacy.accent) && legacy.radius === '4px' && legacy.texture === 'hatch' && legacy.size === '120', JSON.stringify(legacy))

  // Explicit Dark travels laptop -> phone (saved Light, OS Light), survives view change and return, leaves saved theme untouched (fresh load & same-tab hashchange).
  const laptop = await tab('links-rt-laptop', { w: 1280, h: 900, dark: false })
  await laptop.open()
  await laptop.ev(`document.getElementById('theme').click(); document.getElementById('theme').click()`)
  await laptop.go('advisory')
  await laptop.set('accentD', '#66FFCC')
  const darkShare = await laptop.link()
  const darkHash = darkShare.slice(darkShare.indexOf('#'))
  const phoneSeed = await tab('links-rt-phone-seed', { w: 390, h: 844, dark: false })
  await phoneSeed.open()
  await phoneSeed.ev(`document.getElementById('theme').click()`)
  await phoneSeed.set('radius', 6)
  // 1) Fresh document load in same browser context (existing saved Light + radius=6)
  const phoneFresh = await tab('links-rt-phone-fresh', { w: 390, h: 844, dark: false, context: phoneSeed.context })
  await phoneFresh.open(darkHash)
  const freshRes = await phoneFresh.ev(`({ view: document.getElementById('stage').dataset.view, theme: document.documentElement.dataset.mbTheme, bg: getComputedStyle(document.documentElement).backgroundColor, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value, link: document.querySelector('.kp-link-out').value })`)
  await phoneFresh.go('studio')
  const backShare = await phoneFresh.link()
  check('fresh load carries explicit Dark and edits without touching saved Light', freshRes.view === 'advisory' && freshRes.theme === 'dark' && freshRes.storedTheme === 'light' && freshRes.radius === '16' && /theme=dark/.test(backShare) && !/view=advisory/.test(backShare), JSON.stringify({ freshRes, backShare }))
  // 2) Same-tab hash navigation in already-open phoneSeed session (no reload)
  await phoneSeed.ev(`location.hash = ${JSON.stringify(darkHash)}`)
  await sleep(250)
  const sameTabRes = await phoneSeed.ev(`({ view: document.getElementById('stage').dataset.view, theme: document.documentElement.dataset.mbTheme, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value, link: document.querySelector('.kp-link-out').value })`)
  check('same-tab hash navigation applies view, edits and traveling Dark without touching saved Light', sameTabRes.view === 'advisory' && sameTabRes.theme === 'dark' && sameTabRes.storedTheme === 'light' && sameTabRes.radius === '16' && sameTabRes.link === darkShare, JSON.stringify(sameTabRes))
  // 3) System link (including default Studio + System) follows receiving device OS live despite saved explicit theme
  const sysSender = await tab('links-rt-sys', { w: 1280, h: 900, dark: true })
  await sysSender.open()
  const defaultSysShare = await sysSender.link()
  const defaultSysHash = defaultSysShare.slice(defaultSysShare.indexOf('#'))
  await phoneSeed.ev(`location.hash = ${JSON.stringify(defaultSysHash)}`)
  await sleep(250)
  await phoneSeed.media(false, false)
  await sleep(150)
  const sysLightBg = await phoneSeed.ev(`({ bg: getComputedStyle(document.documentElement).backgroundColor, attr: document.documentElement.dataset.mbTheme ?? null, storedTheme: localStorage.getItem('manaburn.theme'), radius: document.getElementById('k-radius').value })`)
  await phoneSeed.media(true, false)
  await sleep(200)
  const sysDarkBg = await phoneSeed.ev(`getComputedStyle(document.documentElement).backgroundColor`)
  // Outside the link (fresh bare #kit tab in phoneSeed.context) still uses saved Light!
  const outsideTab = await tab('links-rt-outside', { w: 390, h: 844, dark: true, context: phoneSeed.context })
  await outsideTab.open('#kit')
  const outsideRes = await outsideTab.ev(`({ theme: document.documentElement.dataset.mbTheme, radius: document.getElementById('k-radius').value, storedTheme: localStorage.getItem('manaburn.theme') })`)
  check('shared default Studio + System follows receiver OS live and leaves usual theme/edits alone outside link', /theme=system/.test(defaultSysHash) && sysLightBg.attr === null && sysLightBg.storedTheme === 'light' && sysLightBg.radius === '16' && sysLightBg.bg !== sysDarkBg && outsideRes.theme === 'light' && outsideRes.radius === '6', JSON.stringify({ defaultSysHash, sysLightBg, sysDarkBg, outsideRes }))
}

// ---- fit: overflow and touch targets ------------------------------------------------
const fitScan = `(() => {
  const small = []
  for (const el of document.querySelectorAll('#stage a, #stage button, #stage input, #stage select, #panel button, #panel input, #panel select, .kit-float button')) {
    if (!el.checkVisibility()) continue
    if (el.closest('p, .kit-detail p') && el.matches('a')) continue
    const box = (el.matches('input[type=radio], input[type=checkbox]') ? el.closest('label') : el).getBoundingClientRect()
    if (!box.width) continue
    const hit = el.matches('.kc-reset') ? 44 : Math.min(box.width, box.height)
    if (hit < 43.5 && !(el.type === 'range' && box.height >= 43.5)) small.push((el.textContent.trim() || el.getAttribute('aria-label') || el.name || el.className).slice(0, 24) + ' ' + Math.round(box.width) + 'x' + Math.round(box.height))
  }
  const stage = document.getElementById('stage')
  return { overflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth), small }
})()`
if (want('fit')) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    for (const dark of [false, true]) {
      const t = await tab(`fit-${w}-${dark ? 'dark' : 'light'}`, { w, h, dark })
      await t.open()
      for (const view of VIEWS) {
        await t.go(view)
        await sleep(120)
        const r = await t.ev(fitScan)
        check(`fit ${w}px ${dark ? 'Dark' : 'Light'} ${view}: 0px overflow${w < 600 ? ', 44px targets' : ''}`, r.overflow <= 0 && (w >= 600 || r.small.length === 0), `overflow ${r.overflow}px${r.small.length ? '; small: ' + r.small.join(', ') : ''}`)
      }
    }
  }
  for (const dark of [false, true]) {
    const label = dark ? 'Dark' : 'Light'
    const m = await tab(`fit-mobile-hidden-${dark ? 'dark' : 'light'}`, { w: 390, h: 844, dark })
    await m.open()
    await m.click('#toggle')
    await sleep(350)
    const hit = await m.ev(`(() => {
      const stage = document.getElementById('stage')
      const door = document.querySelector('.ms-door')
      const arrow = document.querySelector('.ms-door .ms-go i')
      const fl = document.querySelector('.kit-float')
      const ab = arrow.getBoundingClientRect()
      const top = document.elementFromPoint(ab.left + ab.width / 2, ab.top + ab.height / 2)
      return {
        scrollTop: stage.scrollTop,
        disjoint: stage.getBoundingClientRect().bottom <= fl.getBoundingClientRect().top + 0.5,
        hitsDoor: Boolean(top && door.contains(top)),
        hitsFloat: Boolean(top && fl.contains(top)),
        arrowCenter: [Math.round(ab.left + ab.width / 2), Math.round(ab.top + ab.height / 2)],
        floatBottom: Math.round(fl.getBoundingClientRect().bottom),
      }
    })()`)
    await m.click('.ms-door .ms-go i')
    await sleep(300)
    const nav = await m.ev(`({ view: document.getElementById('stage').dataset.view, panel: document.getElementById('kit').dataset.panel })`)
    check(`fit 390x844 ${label} Studio controls-hidden: arrow unobstructed and opens Advisory`, hit.scrollTop === 0 && hit.disjoint && hit.hitsDoor && !hit.hitsFloat && nav.view === 'advisory' && nav.panel === 'hidden', JSON.stringify({ hit, nav }))
    const advFit = await m.ev(fitScan)
    await m.click('.ms-rung[data-rung="Build Sprint"]')
    const advAction = await m.ev(`(() => {
      const req = document.getElementById('request')
      req.scrollIntoView({ block: 'center', behavior: 'instant' })
      const b = req.getBoundingClientRect()
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      const fl = document.querySelector('.kit-float')
      return {
        label: document.getElementById('request-label').textContent,
        hitsRequest: Boolean(top && req.contains(top)),
        hitsFloat: Boolean(top && fl.contains(top)),
      }
    })()`)
    await m.click('#toggle')
    await sleep(350)
    const reopened = await m.ev(`({ panel: document.getElementById('kit').dataset.panel, view: document.getElementById('stage').dataset.view })`)
    check(`fit 390x844 ${label} mobile Advisory controls-hidden: rung, CTA and Show controls work with 0px overflow`, advFit.overflow <= 0 && advFit.small.length === 0 && advAction.label === 'Request a Build Sprint' && advAction.hitsRequest && !advAction.hitsFloat && reopened.panel === 'open' && reopened.view === 'advisory', JSON.stringify({ advFit, advAction, reopened }))
  }
  const ph = await tab('fit-phone-heights', { w: 390, h: 667 })
  await ph.open()
  await ph.click('#toggle')
  await sleep(300)
  for (const h of [667, 740, 844, 915]) {
    await ph.size(390, h)
    await sleep(150)
    const studio = await ph.ev(`(() => {
      const stage = document.getElementById('stage')
      stage.scrollTop = 0
      const arrow = document.querySelector('.ms-door .ms-go i')
      if (arrow.getBoundingClientRect().bottom > stage.getBoundingClientRect().bottom) arrow.scrollIntoView({ block: 'center', behavior: 'instant' })
      const ab = arrow.getBoundingClientRect()
      const fl = document.querySelector('.kit-float').getBoundingClientRect()
      const top = document.elementFromPoint(ab.left + ab.width / 2, ab.top + ab.height / 2)
      return {
        disjoint: stage.getBoundingClientRect().bottom <= fl.top + 0.5,
        hitsDoor: Boolean(top && document.querySelector('.ms-door').contains(top)),
        overflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth),
      }
    })()`)
    const scan = await ph.ev(fitScan)
    check(`fit 390x${h} controls-hidden Studio: 0px overflow, 44px targets, arrow unobstructed`, studio.disjoint && studio.hitsDoor && studio.overflow <= 0 && scan.overflow <= 0 && scan.small.length === 0, JSON.stringify({ studio, small: scan.small }))
  }
  const dt = await tab('fit-desktop-hidden', { w: 1280, h: 900 })
  await dt.open()
  await dt.click('#toggle')
  await sleep(300)
  const desk = await dt.ev(`(() => {
    const s = document.getElementById('stage').getBoundingClientRect()
    const f = document.querySelector('.kit-float').getBoundingClientRect()
    return { stageW: Math.round(s.width), stageH: Math.round(s.height), floatW: Math.round(f.width), floatRight: Math.round(f.right), floatMidY: Math.round(f.top + f.height / 2) }
  })()`)
  check('fit 1280x900 desktop controls-hidden keeps full stage and mid-right float', desk.stageW === 1280 && desk.stageH === 900 && desk.floatW < 100 && desk.floatRight >= 1260 && Math.abs(desk.floatMidY - 450) < 20, JSON.stringify(desk))
  const t = await tab('fit-extreme', { w: 390, h: 844 })
  await t.open()
  for (const [k, v] of Object.entries({ displaySize: 160, bodySize: 160, metaSize: 160, gap: 200, margin: 200, pad: 48, size: 60, row: 72, displayTracking: 40, bodyTracking: 40, metaTracking: 80 })) await t.set(k, v)
  for (const view of VIEWS) {
    await t.go(view)
    await sleep(120)
    const r = await t.ev(fitScan)
    check(`fit 390px at extreme type and spacing, ${view}: 0px overflow`, r.overflow <= 0, `overflow ${r.overflow}px`)
  }
  // Advisory phone cards at large mono type: price and duration stay readable inside every card.
  for (const dark of [false, true]) {
    const adv = await tab(`fit-advisory-mono-${dark ? 'dark' : 'light'}`, { w: 390, h: 844, dark })
    await adv.open()
    await adv.go('advisory')
    for (const [k, v] of Object.entries({ displayFace: 'mono', displaySize: 160, metaFace: 'mono', metaSize: 160 })) await adv.set(k, v)
    await adv.click('#toggle')
    await sleep(300)
    const cards = await adv.ev(`(() => {
      const stage = document.getElementById('stage')
      return {
        stageOverflow: Math.max(document.documentElement.scrollWidth - innerWidth, stage.scrollWidth - stage.clientWidth),
        cards: [...document.querySelectorAll('.ms-rung')].map((card) => {
          const cr = card.getBoundingClientRect()
          const cs = getComputedStyle(card)
          const innerRight = cr.right - parseFloat(cs.paddingRight) + 0.5
          const dur = card.querySelector('.n span:last-child').getBoundingClientRect()
          const nm = card.querySelector('.nm').getBoundingClientRect()
          const pr = card.querySelector('.pr').getBoundingClientRect()
          const overlap = Math.min(nm.right, pr.right) > Math.max(nm.left, pr.left) && Math.min(nm.bottom, pr.bottom) > Math.max(nm.top, pr.top)
          return {
            rung: card.dataset.rung,
            overflowX: card.scrollWidth - card.clientWidth,
            durFits: dur.right <= innerRight && dur.left >= cr.left,
            priceFits: pr.right <= innerRight && pr.left >= cr.left,
            nameFits: nm.right <= innerRight && nm.left >= cr.left,
            overlap,
          }
        }),
      }
    })()`)
    const ok = cards.stageOverflow <= 0 && cards.cards.every((c) => c.overflowX <= 0 && c.durFits && c.priceFits && c.nameFits && !c.overlap)
    check(`fit 390px ${dark ? 'Dark' : 'Light'} Advisory large mono cards: price and duration stay inside every card`, ok, JSON.stringify(cards))
  }
  // Inner text ranges and interactive geometry across all 9 views at offered mono/tracking extremes (controls open and hidden, fresh and same-tab).
  const innerRangeScan = `(() => {
    const stage = document.getElementById('stage')
    const sr = stage.getBoundingClientRect()
    const badText = []
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
    for (let node; (node = walker.nextNode());) {
      const text = node.textContent.trim()
      if (!text) continue
      const el = node.parentElement
      if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden="true"], .om-table-wrap, pre')) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width <= 0.1 || r.height <= 0.1) continue
        if (r.left < sr.left - 0.75 || r.right > sr.right + 0.75) { badText.push(text.slice(0, 28) + ' [' + r.left.toFixed(1) + ',' + r.right.toFixed(1) + ']'); break }
      }
    }
    const badEl = []
    for (const el of document.querySelectorAll('#stage a, #stage button, #stage .ms-hdr, #stage .app-top, #stage .app-nav, #stage .ms-cta-row, #stage .ms-note, #stage .kit-result-head, #stage .inbox-row')) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden="true"], .om-table-wrap')) continue
      const r = el.getBoundingClientRect()
      if (r.width > 0.5 && (r.left < sr.left - 0.75 || r.right > sr.right + 0.75)) badEl.push((el.textContent || el.className).trim().slice(0, 28) + ' right=' + r.right.toFixed(1))
    }
    return { docOx: document.documentElement.scrollWidth - innerWidth, stageOx: stage.scrollWidth - stage.clientWidth, badText, badEl }
  })()`
  const monoHash = '#kit?v=2&view=inbox&theme=light&accentL=4A6A26&accentD=9CBF6A&bodyFace=mono&bodySize=160&bodyTracking=40&metaSize=160'
  for (const mode of ['fresh', 'sametab']) {
    const m = await tab(`fit-390-inner-${mode}`, { w: 390, h: 844, dark: false })
    if (mode === 'fresh') await m.open(monoHash)
    else { await m.open('#kit'); await m.ev(`location.hash = ${JSON.stringify(monoHash)}`); await sleep(300) }
    for (const hide of [true, false]) {
      await m.ev(`(() => { const open = document.getElementById('kit').dataset.panel === 'open'; if (open === ${hide}) document.getElementById('toggle').click() })()`)
      await sleep(250)
      const issues = []
      for (const view of VIEWS) {
        await m.go(view)
        await sleep(120)
        if (view === 'advisory') await m.ev(`document.querySelector('.ms-rung[data-rung="Leverage Retainer"]').click()`)
        const r = await m.ev(innerRangeScan)
        if (r.docOx > 0 || r.stageOx > 0 || r.badText.length || r.badEl.length) issues.push(`${view}: ${JSON.stringify(r)}`)
      }
      check(`fit 390px ${mode} ${hide ? 'controls-hidden' : 'controls-open'} mono 160% + tracking across all 9 views: 0 inner clipping/overflow`, issues.length === 0, issues.slice(0, 4).join(' | '))
    }
  }
}

// ---- contrast: every accent preset, both themes --------------------------------------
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
  const walker = document.createTreeWalker(document.getElementById('stage'), NodeFilter.SHOW_TEXT)
  for (let node; (node = walker.nextNode());) {
    const el = node.parentElement
    if (!node.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.mb-sr, [aria-hidden=true], .ms-door')) continue
    if (el.closest('button:disabled, input:disabled, label:has(input:disabled), fieldset:disabled')) continue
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
if (want('contrast')) {
  for (const dark of [false, true]) {
    const t = await tab(`contrast-${dark ? 'dark' : 'light'}`, { dark })
    await t.open()
    await t.set('bodySize', 85)
    await t.set('metaSize', 85)
    for (const accent of ['vermilion', 'ultramarine', 'moss', 'ochre', 'plum']) {
      await t.ev(`(() => { const r = document.querySelector('input[name=k-accent-preset][value=${accent}]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })) })()`)
      const fails = []
      let n = 0
      for (const view of VIEWS) {
        await t.go(view)
        if (view === 'spellbook') await t.ev(`(() => { document.querySelector('#q').value = 'design'; document.querySelector('#search').requestSubmit() })()`)
        await t.send('Page.bringToFront')
        await t.ev(`Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))])`)
        await sleep(150)
        const r = await t.ev(contrastScan)
        n += r.checked
        fails.push(...r.fails.map((f) => `${view}: ${f}`))
      }
      check(`contrast ${dark ? 'Dark' : 'Light'} ${accent} at 85% type, every view`, fails.length === 0, `${n} text runs${fails.length ? '; ' + fails.slice(0, 8).join('; ') : ''}`)
    }
  }
}

check('no console, CSP or page errors', problems.length === 0, problems.join(' | '))
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} browser checks passed${failed ? `, ${failed} failed` : ''}`)
ws.close()
cleanup()
process.exit(failed ? 1 : 0)
