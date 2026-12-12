import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACCENTS, DEFAULTS, FACES, KEYS, SCHEMA, STORE_KEY, THEMES, VIEWS, accentText, contrast, css, cssLines, decode, encode, exportJSON,
  fieldFor, isKitHash, keysIn, linkThemeEnv, load, normalize, open, reduce, save, session, shown, springFor,
} from '../kit/design.mjs'
import { THEME_KEY, createTheme } from '../src/theme.mjs'

const variation = {
  ...DEFAULTS, canvasL: '#F4F0FF', accentL: '#2F4FC4', accentD: '#7EA2FF', textD: '#FFFFFF', lineAlphaL: 30,
  displayFace: 'sans', displayWeight: 600, displaySize: 120, bodyLeading: 170, metaTracking: 40,
  measure: 56, gap: 150, radius: 4, stroke: 2, elevation: 2, button: 0, size: 52, press: 8, timing: 300,
  stiffness: 200, damping: 30, texture: 'dots', form: 'contours', cell: 5.5, dot: 60, count: 9, speed: 250,
  balance: -40, intensity: 70, calm: 48, lens: 180, lensReach: 200, ripple: 0, rippleReach: 60,
}
const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial))
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) }
}
// A real link copied from the first preview at https://manaburn.misty-step.workers.dev/#kit
const OLD_LINK = '#kit?accent=moss&type=120&density=compact&shape=square&press=deep&spring=bouncy&texture=hatch&pointer=ripple&intensity=40'

test('a share link reproduces the view and every setting, and nothing else', () => {
  const hash = encode(variation, 'ledger')
  assert.match(hash, /^#kit\?v=2&view=ledger&/)
  assert.deepEqual(decode(hash), { design: normalize(variation), view: 'ledger', theme: null })
  for (const key of KEYS) {
    const rule = SCHEMA[key]
    const values = rule.kind === 'choice' ? rule.values : rule.kind === 'color' ? ['#000000', '#ABCDEF'] : [rule.min, rule.max]
    for (const value of values) {
      const design = normalize({ ...DEFAULTS, [key]: value })
      assert.deepEqual(decode(encode(design)).design ?? DEFAULTS, design, `${key}=${value}`)
    }
  }
  assert.equal(encode(DEFAULTS), '#kit', 'the defaults on Studio need no parameters')
  assert.equal(encode(DEFAULTS, 'inbox'), '#kit?v=2&view=inbox')
  assert.deepEqual(decode('#kit?v=2&view=inbox'), { design: null, view: 'inbox', theme: null })
  assert.deepEqual(decode('#kit'), { design: null, view: null, theme: null })
  assert.deepEqual(decode(''), { design: null, view: null, theme: null })
  for (const mode of THEMES) {
    const withTheme = encode(variation, 'ledger', mode)
    assert.deepEqual(decode(withTheme), { design: normalize(variation), view: 'ledger', theme: mode })
    const defaultStudio = encode(DEFAULTS, 'studio', mode)
    assert.equal(defaultStudio, `#kit?v=2&theme=${mode}`, `newly shared default Studio + ${mode} stays distinct from bare #kit`)
    assert.deepEqual(decode(defaultStudio), { design: null, view: null, theme: mode })
    const defaultAdvisory = encode(DEFAULTS, 'advisory', mode)
    assert.equal(defaultAdvisory, `#kit?v=2&view=advisory&theme=${mode}`)
    assert.deepEqual(decode(defaultAdvisory), { design: null, view: 'advisory', theme: mode })
  }
  assert.equal(encode(DEFAULTS, '__proto__', 'sepia'), '#kit')
  const leaked = encode({ ...variation, q: 'secret search', email: 'me@example.com' })
  assert.doesNotMatch(leaked, /secret|example\.com|q=|email/)
  for (const key of new URLSearchParams(leaked.slice(5)).keys()) assert.ok(key === 'v' || key in SCHEMA, key)
  const leakedWithTheme = encode({ ...variation, q: 'secret search', email: 'me@example.com' }, 'advisory', 'dark')
  assert.doesNotMatch(leakedWithTheme, /secret|example\.com|q=|email/)
  for (const key of new URLSearchParams(leakedWithTheme.slice(5)).keys()) assert.ok(key === 'v' || key === 'view' || key === 'theme' || key in SCHEMA, key)
})

test('a first-preview link still opens its design, translated setting by setting', () => {
  const { design, view } = decode(OLD_LINK)
  assert.equal(view, null)
  assert.equal(design.accentL, ACCENTS.moss.light)
  assert.equal(design.accentD, ACCENTS.moss.dark)
  assert.deepEqual([design.displaySize, design.bodySize, design.metaSize], [120, 120, 120])
  assert.deepEqual([design.gap, design.pad], [75, 15])
  assert.deepEqual([design.button, design.radius], [4, 6])
  assert.equal(design.press, 7)
  assert.deepEqual(springFor(design), { leadingK: 300, trailingK: 150, dampingRatio: 0.3 })
  assert.equal(design.texture, 'hatch')
  assert.deepEqual([design.lens, design.ripple], [100, 100])
  assert.equal(design.intensity, 40)
  assert.ok(css(design).includes(`--mb-accent: light-dark(${ACCENTS.moss.light}, ${ACCENTS.moss.dark});`))
  assert.ok(css(design).includes(`--mb-accent-text: light-dark(${ACCENTS.moss.text[0]}, ${ACCENTS.moss.text[1]});`))
  assert.deepEqual(decode('#kit?pointer=still').design, normalize({ lens: 0, ripple: 0 }))
  assert.deepEqual(decode('#kit?spring=calm&shape=soft').design, normalize({ stiffness: 90, damping: 100, button: 12, radius: 12 }))
  // Opening an old link starts a variation from it, on Studio.
  const opened = open(OLD_LINK, memory())
  assert.deepEqual(opened.start, design)
  assert.equal(opened.view, 'studio')
  // Re-sharing it produces a v2 link that reopens the same design.
  assert.deepEqual(decode(encode(design)).design, design)
})

test('decoding a hostile or stale link keeps only valid settings', () => {
  assert.deepEqual(decode('#kit?accent=%3Cscript%3E&type=999&intensity=-4&shape=pill&q=hello&density=airy').design, normalize({ gap: 130, pad: 26, button: 25, radius: 16, displaySize: 160, bodySize: 160, metaSize: 160, intensity: 0 }))
  assert.equal(decode('#kit?q=only-form-input').design, null)
  assert.deepEqual(decode('#kit?v=2&canvasL=zzzzzz&cell=3.7&count=99&view=__proto__&displayFace=constructor').design, normalize({ cell: 3.5, count: 10 }))
  assert.equal(decode('#kit?v=2&view=__proto__').view, null)
  assert.deepEqual(normalize({ texture: '__proto__', form: 'toString' }), DEFAULTS)
  // A weight the face does not ship snaps to one it does.
  assert.equal(normalize({ displayFace: 'serif', displayWeight: 600 }).displayWeight, 400)
  assert.equal(normalize({ metaFace: 'mono', metaWeight: 600 }).metaWeight, 500)
})

test('the applied and exported CSS carries exactly the changed settings', () => {
  assert.deepEqual(cssLines(DEFAULTS), [])
  assert.match(css(DEFAULTS), /nothing to override/)
  const out = css(variation, '.app')
  assert.ok(out.startsWith('.app {\n'))
  for (const line of [
    '--mb-canvas: light-dark(#F4F0FF, #0E1115);', '--mb-ink: light-dark(#1B1A16, #FFFFFF);',
    '--mb-accent: light-dark(#2F4FC4, #7EA2FF);', '--mb-line: light-dark(#1B1A164D, #ECE8DE1F);',
    "--mb-display: 'IBM Plex Sans', sans-serif;", '--mb-display-weight: 600;', '--mb-display-scale: 1.2;',
    '--mb-body-leading: 1.7;', '--mb-meta-tracking: 0.04em;', '--mb-measure: 56ch;', '--mb-space-4: 24px;',
    '--mb-card-radius: 4px;', '--mb-stroke: 2px;', '--mb-hairline: var(--mb-stroke) solid var(--mb-line);',
    '--mb-pill-radius: 0px;', '--mb-tap: 52px;', '--mb-press-scale: 0.92;', '--mb-press-time: 300ms;',
    '--mb-field-intensity: 0.7;', '--mb-field-cell: 22px;', '--mb-field-dot: 0.6;',
  ]) assert.ok(out.includes(line), line)
  assert.ok(css({ ...DEFAULTS, button: 25 }).includes('nothing to override'))
  const json = JSON.parse(exportJSON(variation))
  assert.deepEqual(Object.keys(json.manaburn).sort(), Object.keys(variation).filter((k) => variation[k] !== DEFAULTS[k]).sort())
  assert.deepEqual(json.springs.segment, { leadingK: 200, trailingK: 100, dampingRatio: 0.3 })
  assert.equal(json.field.texture, 'dots')
  assert.equal(json.field.lensReach, 2)
  assert.deepEqual(json.css, cssLines(variation))
})

test('accent text keeps 4.5:1 for presets and for any custom accent or canvas', () => {
  for (const [id, { light, dark, text }] of Object.entries(ACCENTS)) {
    for (const paper of ['#ECE7DB', '#F3EFE5']) assert.ok(contrast(light, paper) >= 3 && contrast(text[0], paper) >= 4.5, id)
    for (const slate of ['#0E1115', '#13171C']) assert.ok(contrast(dark, slate) >= 3 && contrast(text[1], slate) >= 4.5, id)
    assert.deepEqual(accentText({ ...DEFAULTS, accentL: light, accentD: dark }), text)
  }
  for (const [accentL, canvasL] of [['#FFD000', '#FFFFFF'], ['#FF8A00', '#F4E1C1'], ['#00FFAA', '#ECE7DB']]) {
    const d = normalize({ accentL, canvasL })
    const [t] = accentText(d)
    assert.ok(contrast(t, d.canvasL) >= 4.5 && contrast(t, d.surfaceL) >= 4.5, `${accentL} on ${canvasL}: ${t}`)
  }
})

test('field parameters follow the page unless a form is chosen', () => {
  assert.equal(fieldFor(DEFAULTS, 'studio').form, 'organic')
  assert.equal(fieldFor(DEFAULTS, 'advisory').form, 'contours')
  assert.equal(fieldFor({ ...DEFAULTS, form: 'organic' }, 'advisory').form, 'organic')
  assert.equal(fieldFor({ ...DEFAULTS, form: 'contours' }, 'studio').form, 'contours')
  assert.equal(fieldFor(DEFAULTS, 'studio').colors.accent, null, 'the source field colors stay until the accent changes')
  assert.deepEqual(fieldFor(variation, 'studio').colors.accent, ['#2F4FC4', '#7EA2FF'])
  const f = fieldFor(variation, 'inbox')
  assert.deepEqual([f.cell, f.dot, f.count, f.speed, f.balance, f.calm, f.lens, f.ripple], [5.5, 0.6, 9, 2.5, -0.4, 48, 1.8, 0])
  for (const view of Object.keys(VIEWS)) assert.ok(['organic', 'contours'].includes(fieldFor(DEFAULTS, view).form))
  for (const face of Object.values(FACES)) assert.ok(face.weights.length >= 1)
})

test('comparing shows the starting point without losing edits', () => {
  let s = session()
  s = reduce(s, { type: 'edit', key: 'accentL', value: '#8A3A78' })
  s = reduce(s, { type: 'edit', key: 'bodySize', value: 115 })
  const edits = s.edits
  s = reduce(s, { type: 'compare' })
  assert.deepEqual(shown(s), DEFAULTS)
  assert.equal(reduce(s, { type: 'edit', key: 'accentL', value: '#4A6A26' }), s, 'edits are frozen while comparing')
  s = reduce(s, { type: 'view', view: 'inbox' })
  assert.equal(s.view, 'inbox', 'changing the page keeps the comparison and the edits')
  s = reduce(s, { type: 'compare' })
  assert.deepEqual(shown(s), edits)
  s = reduce(s, { type: 'edit', key: 'accentL', value: 'not-a-colour' })
  assert.equal(s.edits.accentL, '#8A3A78')
  assert.equal(reduce(s, { type: 'view', view: 'nowhere' }), s)
})

test('reset one setting, one group or everything; bulk resets can be undone', () => {
  let s = session(variation)
  s = reduce(s, { type: 'reset', key: 'radius' })
  assert.equal(s.edits.radius, DEFAULTS.radius)
  assert.equal(s.edits.stroke, variation.stroke)
  assert.equal(s.undo, null, 'a single reset is its own undo')
  s = reduce(s, { type: 'reset', group: 'field' })
  for (const k of keysIn('field')) assert.equal(s.edits[k], DEFAULTS[k], k)
  assert.equal(s.edits.measure, variation.measure)
  s = reduce(s, { type: 'undo' })
  assert.equal(s.edits.texture, 'dots')
  assert.equal(s.edits.radius, DEFAULTS.radius)
  s = reduce(s, { type: 'reset' })
  assert.deepEqual(s.edits, DEFAULTS)
  assert.deepEqual(s.start, normalize(variation), 'the starting point survives reset')
  s = reduce(s, { type: 'undo' })
  assert.equal(s.edits.texture, 'dots')
  assert.equal(reduce(s, { type: 'reset', key: 'nope' }), s)
})

test('edits, the starting point and the view persist; a shared link wins over saved edits', () => {
  const storage = memory()
  let s = reduce(session(), { type: 'edit', key: 'radius', value: 6 })
  s = reduce(s, { type: 'view', view: 'settings' })
  s = reduce(s, { type: 'compare', on: true })
  save(storage, s)
  const raw = storage.data.get(STORE_KEY)
  assert.doesNotMatch(raw, /comparing|undo/)
  const reloaded = load(storage)
  assert.deepEqual(reloaded.edits, normalize({ radius: 6 }))
  assert.deepEqual(reloaded.start, DEFAULTS)
  assert.equal(reloaded.view, 'settings')
  assert.equal(reloaded.comparing, false)
  assert.deepEqual(open('#kit', storage).edits, normalize({ radius: 6 }))
  assert.equal(open('#kit?v=2&view=guide', storage).view, 'guide', 'a view-only link keeps saved edits')
  assert.deepEqual(open('#kit?v=2&view=guide', storage).edits, normalize({ radius: 6 }))
  assert.deepEqual(open('#kit?v=2&radius=20', storage).edits, normalize({ radius: 20 }))
})

test('a session saved by the first preview migrates instead of being dropped', () => {
  const storage = memory({ [STORE_KEY]: JSON.stringify({ start: { accent: 'vermilion', type: 100 }, edits: { accent: 'plum', type: 110, texture: 'dots', pointer: 'still' } }) })
  const s = load(storage)
  assert.equal(s.edits.accentL, ACCENTS.plum.light)
  assert.deepEqual([s.edits.bodySize, s.edits.texture, s.edits.lens, s.edits.ripple], [110, 'dots', 0, 0])
  assert.deepEqual(s.start, DEFAULTS)
})

test('corrupt, hostile or blocked storage falls back to defaults', () => {
  for (const raw of ['{', 'null', '42', '"x"', '[]', JSON.stringify({ edits: { accentL: 'nope', radius: 'x' } })]) {
    assert.deepEqual(load(memory({ [STORE_KEY]: raw })).edits, DEFAULTS, raw)
  }
  const blocked = { getItem() { throw new DOMException('no', 'SecurityError') }, setItem() { throw new DOMException('no', 'QuotaExceededError') } }
  assert.deepEqual(load(blocked), session())
  assert.doesNotThrow(() => save(blocked, session()))
  assert.deepEqual(load(undefined), session())
})

function mockBrowser({ dark = false, savedTheme = null, savedKit = null } = {}) {
  const store = memory({
    ...(savedTheme !== null ? { [THEME_KEY]: savedTheme } : {}),
    ...(savedKit !== null ? { [STORE_KEY]: savedKit } : {}),
  })
  const media = new EventTarget()
  media.matches = dark
  const meta = { content: 'light dark' }
  const root = { dataset: {} }
  const env = Object.assign(new EventTarget(), {
    localStorage: store,
    document: {
      documentElement: root,
      querySelector: (s) => (s === 'meta[name="color-scheme"]' ? meta : null),
    },
    matchMedia: () => media,
  })
  const setOS = (nextDark) => {
    media.matches = nextDark
    media.dispatchEvent(new Event('change'))
  }
  return { env, store, root, meta, setOS }
}

test('shared themes travel (including default Studio/view + System), follow live OS, and leave saved usual theme alone', () => {
  const savedKit = JSON.stringify({ v: 2, view: 'settings', start: DEFAULTS, edits: normalize({ radius: 6 }) })
  // Newly shared default Studio + System and view + System never pick up unrelated saved edits or saved explicit theme.
  const studioSystem = encode(DEFAULTS, 'studio', 'system')
  assert.equal(studioSystem, '#kit?v=2&theme=system')
  const { env, store, root, meta, setOS } = mockBrowser({ dark: false, savedTheme: 'dark', savedKit })

  const openedDefault = open(studioSystem, store)
  assert.equal(openedDefault.view, 'studio')
  assert.deepEqual(openedDefault.edits, DEFAULTS)
  assert.equal(openedDefault.theme, 'system')

  const linkTheme = createTheme(linkThemeEnv(openedDefault.theme, env))
  assert.equal(linkTheme.preference, 'system')
  assert.equal(linkTheme.resolved, 'light', 'System follows receiving device OS, not saved dark')
  assert.equal(root.dataset.mbTheme, undefined)
  assert.equal(meta.content, 'light dark')
  setOS(true)
  assert.equal(linkTheme.resolved, 'dark', 'System reacts live to OS change')
  setOS(false)
  assert.equal(linkTheme.resolved, 'light')
  assert.equal(store.getItem(THEME_KEY), 'dark', 'saved usual theme is untouched')

  // View + System with no edits also starts clean from defaults without unrelated saved edits.
  const advisorySystem = encode(DEFAULTS, 'advisory', 'system')
  const openedViewSystem = open(advisorySystem, store)
  assert.equal(openedViewSystem.view, 'advisory')
  assert.deepEqual(openedViewSystem.edits, DEFAULTS)
  assert.equal(openedViewSystem.theme, 'system')

  // Explicit Light or Dark travels, ignores OS flips, and leaves saved usual theme untouched even if toggled in-link.
  linkTheme.destroy()
  const darkLink = encode(normalize({ accentD: '#66FFCC' }), 'advisory', 'dark')
  const openedDark = open(darkLink, store)
  const { env: lightEnv, store: lightStore, root: lightRoot, setOS: setLightOS } = mockBrowser({ dark: false, savedTheme: 'light', savedKit })
  const darkLinkTheme = createTheme(linkThemeEnv(openedDark.theme, lightEnv))
  assert.equal(darkLinkTheme.preference, 'dark')
  assert.equal(darkLinkTheme.resolved, 'dark')
  assert.equal(lightRoot.dataset.mbTheme, 'dark')
  setLightOS(true)
  setLightOS(false)
  assert.equal(darkLinkTheme.resolved, 'dark')
  // Round trip back after changing view on phone.
  const changedView = reduce(openedDark, { type: 'view', view: 'ledger' })
  const returnLink = encode(changedView.edits, changedView.view, darkLinkTheme.preference)
  assert.match(returnLink, /^#kit\?v=2&view=ledger&theme=dark&accentD=66FFCC$/)
  // Changing theme inside a shared link mutates only the link-scoped preference, never manaburn.theme.
  darkLinkTheme.set('light')
  assert.equal(darkLinkTheme.preference, 'light')
  assert.equal(lightStore.getItem(THEME_KEY), 'light')
  // Cross-tab storage events on manaburn.theme do not disturb an open shared link.
  lightEnv.dispatchEvent(Object.assign(new Event('storage'), { key: THEME_KEY, newValue: 'dark', storageArea: lightStore }))
  assert.equal(darkLinkTheme.preference, 'light')
  assert.equal(lightRoot.dataset.mbTheme, 'light')
  darkLinkTheme.destroy()

  // Bare #kit resume restores saved usual theme and saved personal design.
  const resumed = open('#kit', lightStore)
  assert.equal(resumed.theme, null)
  assert.equal(resumed.view, 'settings')
  assert.deepEqual(resumed.edits, normalize({ radius: 6 }))
  const usualTheme = createTheme(lightEnv)
  assert.equal(usualTheme.preference, 'light')
  assert.equal(lightRoot.dataset.mbTheme, 'light')
  usualTheme.destroy()

  // Old first-preview link opens in System without modifying saved usual theme.
  const oldOpened = open(OLD_LINK, store)
  assert.equal(oldOpened.theme, 'system')
  assert.equal(oldOpened.view, 'studio')
  assert.equal(store.getItem(THEME_KEY), 'dark')

  // Hostile/private-only hash stays bare resume; non-kit anchors are ignored.
  assert.equal(open('#kit?v=2&theme=sepia&view=__proto__&canvasL=zzzzzz&q=secret', store).theme, null)
  assert.equal(isKitHash('#kit'), true)
  assert.equal(isKitHash('#kit?v=2&theme=dark'), true)
  assert.equal(isKitHash(''), true)
  assert.equal(isKitHash('#stage'), false)
  assert.equal(isKitHash('#studio-h'), false)
})
