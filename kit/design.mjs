/**
 * The playground's design state: every setting someone can tune, how it
 * becomes CSS custom properties and field parameters, how it travels in a
 * link (including links from the first preview), how it persists, and how a
 * variation is compared with its starting point. Pure; no DOM.
 */

// ---- Color helpers ---------------------------------------------------------
const HEX = /^#?([0-9a-f]{6})$/i
export const hex = (value) => {
  const m = HEX.exec(String(value ?? ''))
  return m ? `#${m[1].toUpperCase()}` : undefined
}
const channels = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`
export function luminance(h) {
  const c = channels(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
/** `a` mixed toward `b` by `t` (0–1), in sRGB like CSS color-mix. */
export function mix(a, b, t) {
  const [p, q] = [channels(a), channels(b)]
  return toHex(p.map((v, i) => v + (q[i] - v) * t))
}
/** The accent for small text: the accent itself when it already reads at 4.5:1, otherwise the nearest step toward the text color that does. */
export function textAccent(accent, backgrounds, ink) {
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const c = mix(accent, ink, t)
    if (backgrounds.every((bg) => contrast(c, bg) >= 4.5)) return c
  }
  return ink
}

// Accent presets: `light`/`dark` mark rules, focus and display type (>= 3:1);
// `text` is the same hue for small text (>= 4.5:1 on paper and slate).
export const ACCENTS = Object.freeze({
  vermilion: { label: 'Vermilion', light: '#D23F1E', dark: '#E85B3A', text: ['#BB381B', '#E85B3A'] },
  ultramarine: { label: 'Ultramarine', light: '#2F4FC4', dark: '#7EA2FF', text: ['#2F4FC4', '#7EA2FF'] },
  moss: { label: 'Moss', light: '#4A6A26', dark: '#9CBF6A', text: ['#4A6A26', '#9CBF6A'] },
  ochre: { label: 'Ochre', light: '#946500', dark: '#E0A93B', text: ['#8A5E00', '#E0A93B'] },
  plum: { label: 'Plum', light: '#8A3A78', dark: '#D98CC6', text: ['#8A3A78', '#D98CC6'] },
})

export const FACES = Object.freeze({
  serif: { label: 'Instrument Serif', css: "'Instrument Serif', serif", weights: [400] },
  sans: { label: 'IBM Plex Sans', css: "'IBM Plex Sans', sans-serif", weights: [400, 500, 600] },
  mono: { label: 'IBM Plex Mono', css: "'IBM Plex Mono', monospace", weights: [400, 500] },
})
export const ROLES = Object.freeze({ display: 'Display', body: 'Body', meta: 'Metadata' })

export const VIEWS = Object.freeze({
  studio: { label: 'Studio', product: 'Misty Step', form: 'organic' },
  advisory: { label: 'Advisory', product: 'Misty Step', form: 'contours' },
  spellbook: { label: 'Search', product: 'Spellbook', form: 'organic' },
  guide: { label: 'Field guide', product: 'Spellbook', form: 'organic' },
  inbox: { label: 'Inbox', product: 'Overmind', form: 'contours' },
  run: { label: 'Run detail', product: 'Overmind', form: 'contours' },
  ledger: { label: 'Ledger', product: 'Overmind', form: 'contours' },
  settings: { label: 'Settings', product: 'Overmind', form: 'contours' },
  components: { label: 'Components', product: 'Kit', form: 'organic' },
})
export const DEFAULT_VIEW = 'studio'
export const THEMES = Object.freeze(['system', 'light', 'dark'])

// ---- Schema -----------------------------------------------------------------
// Every setting: its group, label, kind and range. Ranges carry meaningful
// units so the controls can say what a value is. `theme` marks a per-theme
// pair: the panel edits the half that is showing.
const range = (group, label, min, max, step, unit, extra = {}) => ({ group, label, kind: 'range', min, max, step, unit, ...extra })
const choice = (group, label, values, extra = {}) => ({ group, label, kind: 'choice', values, ...extra })
const color = (group, label, theme, extra = {}) => ({ group, label, kind: 'color', theme, ...extra })

export const GROUPS = Object.freeze({
  color: 'Color', type: 'Type', space: 'Space', buttons: 'Buttons and motion', field: 'Field',
})
export const TEXTURES = { halftone: 'Halftone', dots: 'Dots', hatch: 'Hatch', still: 'Still', off: 'Off' }

const schema = {
  canvasL: color('color', 'Canvas', 'light'), canvasD: color('color', 'Canvas', 'dark'),
  surfaceL: color('color', 'Surface', 'light'), surfaceD: color('color', 'Surface', 'dark'),
  textL: color('color', 'Text', 'light'), textD: color('color', 'Text', 'dark'),
  accentL: color('color', 'Accent', 'light'), accentD: color('color', 'Accent', 'dark'),
  lineL: color('color', 'Divider', 'light'), lineD: color('color', 'Divider', 'dark'),
  lineAlphaL: range('color', 'Divider strength', 4, 60, 1, '%', { theme: 'light' }),
  lineAlphaD: range('color', 'Divider strength', 4, 60, 1, '%', { theme: 'dark' }),
}
for (const [role, label] of Object.entries(ROLES)) {
  const leading = { display: [80, 130], body: [120, 200], meta: [110, 200] }[role]
  const tracking = { display: [-40, 40], body: [-20, 40], meta: [-20, 80] }[role]
  Object.assign(schema, {
    [`${role}Face`]: choice('type', `${label} face`, Object.keys(FACES), { role, labels: Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, f.label])) }),
    [`${role}Size`]: range('type', `${label} size`, 70, 160, 5, '%', { role }),
    [`${role}Weight`]: choice('type', `${label} weight`, [400, 500, 600], { role, numeric: true }),
    [`${role}Leading`]: range('type', `${label} leading`, leading[0], leading[1], 1, '×', { role, scale: 100 }),
    [`${role}Tracking`]: range('type', `${label} tracking`, tracking[0], tracking[1], 1, 'em', { role, scale: 1000 }),
  })
}
Object.assign(schema, {
  measure: range('space', 'Reading width', 40, 96, 1, 'ch'),
  margin: range('space', 'Page margins', 50, 200, 5, '%'),
  gap: range('space', 'Gaps', 50, 200, 5, '%'),
  pad: range('space', 'Padding', 8, 48, 1, 'px'),
  row: range('space', 'Row height', 32, 72, 1, 'px'),
  radius: range('space', 'Corner radius', 0, 32, 1, 'px'),
  stroke: range('space', 'Stroke', 0, 3, 0.5, 'px'),
  elevation: range('space', 'Elevation', 0, 3, 1, ''),
  button: range('buttons', 'Button shape', 0, 25, 1, 'px'),
  size: range('buttons', 'Button size', 44, 60, 1, 'px'),
  press: range('buttons', 'Press depth', 0, 10, 0.5, '%'),
  timing: range('buttons', 'Transition', 0, 400, 10, 'ms'),
  stiffness: range('buttons', 'Spring stiffness', 40, 900, 10, 'k'),
  damping: range('buttons', 'Spring damping', 10, 150, 1, 'ζ', { scale: 100 }),
  texture: choice('field', 'Background', Object.keys(TEXTURES), { labels: TEXTURES }),
  form: choice('field', 'Forms', ['auto', 'organic', 'contours'], { labels: { auto: 'Page', organic: 'Organic', contours: 'Contours' } }),
  cell: range('field', 'Dot spacing', 2, 8, 0.5, 'px'),
  dot: range('field', 'Dot size', 40, 100, 5, '%'),
  count: range('field', 'Moving forms', 2, 10, 1, ''),
  speed: range('field', 'Speed', 0, 300, 10, '%'),
  balance: range('field', 'Ink and accent', -100, 100, 5, ''),
  intensity: range('field', 'Intensity', 0, 100, 5, '%'),
  calm: range('field', 'Quiet area', 0, 96, 4, 'px'),
  lens: range('field', 'Lens strength', 0, 200, 10, '%'),
  lensReach: range('field', 'Lens reach', 50, 250, 10, '%'),
  ripple: range('field', 'Ripple strength', 0, 200, 10, '%'),
  rippleReach: range('field', 'Ripple reach', 50, 250, 10, '%'),
})
export const SCHEMA = Object.freeze(schema)
export const KEYS = Object.freeze(Object.keys(SCHEMA))

export const DEFAULTS = Object.freeze({
  canvasL: '#ECE7DB', canvasD: '#0E1115', surfaceL: '#F3EFE5', surfaceD: '#13171C',
  textL: '#1B1A16', textD: '#ECE8DE', accentL: '#D23F1E', accentD: '#E85B3A',
  lineL: '#1B1A16', lineD: '#ECE8DE', lineAlphaL: 15, lineAlphaD: 12,
  displayFace: 'serif', displaySize: 100, displayWeight: 400, displayLeading: 96, displayTracking: -15,
  bodyFace: 'sans', bodySize: 100, bodyWeight: 400, bodyLeading: 155, bodyTracking: 0,
  metaFace: 'mono', metaSize: 100, metaWeight: 400, metaLeading: 145, metaTracking: 0,
  measure: 68, margin: 100, gap: 100, pad: 20, row: 44, radius: 16, stroke: 1, elevation: 0,
  button: 25, size: 44, press: 3, timing: 160, stiffness: 520, damping: 78,
  texture: 'halftone', form: 'auto', cell: 3, dot: 100, count: 6, speed: 100, balance: 0,
  intensity: 100, calm: 16, lens: 100, lensReach: 100, ripple: 100, rippleReach: 100,
})

/** The weights a face really ships; a weight it lacks is unavailable, not faked. */
export const weightsFor = (face) => FACES[face]?.weights ?? [400]
const nearest = (list, n) => list.reduce((best, v) => (Math.abs(v - n) < Math.abs(best - n) ? v : best), list[0])

/** Coerce one value, or undefined when it is not valid for `key`. */
export function coerce(key, value) {
  const rule = Object.hasOwn(SCHEMA, key) ? SCHEMA[key] : undefined
  if (!rule) return undefined
  if (rule.kind === 'color') return hex(value)
  if (rule.kind === 'choice') {
    const v = rule.numeric ? Number(value) : value
    return rule.values.includes(v) ? v : undefined
  }
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN
  if (!Number.isFinite(n)) return undefined
  const stepped = Math.round((n - rule.min) / rule.step) * rule.step + rule.min
  return Math.min(rule.max, Math.max(rule.min, Number(stepped.toFixed(2))))
}

/** A complete design: every key, valid values only, defaults elsewhere, and weights a face really has. */
export function normalize(input) {
  const design = { ...DEFAULTS }
  if (input && typeof input === 'object') {
    for (const key of KEYS) {
      const value = coerce(key, input[key])
      if (value !== undefined) design[key] = value
    }
  }
  for (const role of Object.keys(ROLES)) {
    const weights = weightsFor(design[`${role}Face`])
    design[`${role}Weight`] = nearest(weights, design[`${role}Weight`])
  }
  return design
}

export const same = (a, b) => KEYS.every((key) => a[key] === b[key])
export const changed = (design, base = DEFAULTS) => KEYS.filter((key) => design[key] !== base[key])
export const keysIn = (group) => KEYS.filter((key) => SCHEMA[key].group === group)

// ---- Links -------------------------------------------------------------------
// v2: `#kit?v=2&view=advisory&theme=dark&accentL=2F4FC4…`, only what differs from
// the defaults, plus the chosen theme (`system` | `light` | `dark`) when shared
// so even default Studio + System stays distinct from bare `#kit` resume.
// Colors travel without '#'. Nothing from forms or tasks is encoded.
export function encode(design, view = DEFAULT_VIEW, theme) {
  const params = new URLSearchParams()
  params.set('v', '2')
  if (Object.hasOwn(VIEWS, view) && view !== DEFAULT_VIEW) params.set('view', view)
  if (THEMES.includes(theme)) params.set('theme', theme)
  for (const key of changed(design)) {
    const value = design[key]
    params.set(key, SCHEMA[key].kind === 'color' ? value.slice(1) : String(value))
  }
  const query = params.toString()
  return query === 'v=2' ? '#kit' : `#kit?${query}`
}

// The first preview (manaburn.misty-step.workers.dev) shared nine coarse
// choices. Translate each into the settings it actually drove.
const LEGACY = {
  accent: (v) => ACCENTS[v] && { accentL: ACCENTS[v].light, accentD: ACCENTS[v].dark },
  type: (v) => /^-?\d+$/.test(v) && { displaySize: v, bodySize: v, metaSize: v },
  density: (v) => ({ compact: { gap: 75, pad: 15 }, regular: {}, airy: { gap: 130, pad: 26 } })[v],
  shape: (v) => ({ pill: { button: 25, radius: 16 }, soft: { button: 12, radius: 12 }, square: { button: 4, radius: 6 } })[v],
  press: (v) => ({ soft: { press: 1.5 }, firm: { press: 3 }, deep: { press: 7 } })[v],
  spring: (v) => ({ calm: { stiffness: 90, damping: 100 }, lively: {}, bouncy: { stiffness: 300, damping: 30 } })[v],
  texture: (v) => ['halftone', 'dots', 'hatch', 'off'].includes(v) && { texture: v },
  pointer: (v) => ({ still: { lens: 0, ripple: 0 }, lens: { ripple: 0 }, ripple: {} })[v],
  intensity: (v) => /^-?\d+$/.test(v) && { intensity: v },
}
export const LEGACY_KEYS = Object.freeze(Object.keys(LEGACY))
/** Settings implied by a first-preview design (`{ accent: 'moss', … }`), or null when it carries none. */
export function fromLegacy(get) {
  const found = {}
  let any = false
  for (const key of LEGACY_KEYS) {
    const raw = get(key)
    if (raw == null) continue
    const mapped = LEGACY[key](String(raw))
    if (mapped) {
      Object.assign(found, mapped)
      any = true
    }
  }
  return any ? normalize(found) : null
}

export const isKitHash = (hash) => hash === '' || hash === '#' || /^#kit(?:[/?]|$)/.test(hash ?? '')

/** `{ design, view, theme }` from a `#kit…` hash; fields are null when the link carries none. */
export function decode(hash) {
  const match = /^#kit(?:\/([a-z]+))?(?:\?(.*))?$/.exec(hash ?? '')
  if (!match) return { design: null, view: null, theme: null }
  const params = new URLSearchParams(match[2] ?? '')
  const viewName = params.get('view') ?? match[1]
  const view = viewName && Object.hasOwn(VIEWS, viewName) ? viewName : null
  if (params.get('v') !== '2') return { design: fromLegacy((k) => params.get(k)), view, theme: null }
  const rawTheme = params.get('theme')
  const theme = THEMES.includes(rawTheme) ? rawTheme : null
  const found = {}
  for (const key of KEYS) {
    if (!params.has(key)) continue
    const raw = params.get(key)
    const candidate = SCHEMA[key].kind === 'color' ? `#${raw}` : raw
    if (coerce(key, candidate) !== undefined) found[key] = candidate
  }
  return { design: Object.keys(found).length ? normalize(found) : null, view, theme }
}

// ---- CSS ------------------------------------------------------------------------
const hexA = (h, pct) => `${h}${Math.round((pct / 100) * 255).toString(16).padStart(2, '0').toUpperCase()}`
const SHADOWS = ['none', '0 1px 2px #0000000f, 0 2px 8px #0000000a', '0 2px 4px #00000014, 0 8px 24px #0000000f', '0 4px 8px #0000001a, 0 18px 48px #00000024']
const SPACE = [1, 2, 3, 4, 5, 6, 8, 12]
const ms = (n) => `${Math.round(n)}ms`

/** The accent for small text in each theme. Presets keep their tuned text role. */
export function accentText(design) {
  const preset = Object.values(ACCENTS).find((a) => a.light === design.accentL && a.dark === design.accentD)
  if (preset && design.canvasL === DEFAULTS.canvasL && design.surfaceL === DEFAULTS.surfaceL && design.canvasD === DEFAULTS.canvasD && design.surfaceD === DEFAULTS.surfaceD) return preset.text
  return [
    textAccent(design.accentL, [design.canvasL, design.surfaceL], design.textL),
    textAccent(design.accentD, [design.canvasD, design.surfaceD], design.textD),
  ]
}
const pair = (design, base) => `light-dark(${design[`${base}L`]}, ${design[`${base}D`]})`

/**
 * Custom properties for `selector`, only for what differs from the defaults,
 * plus the roles derived from them. The same text is applied live and exported.
 */
export function cssLines(design) {
  const d = normalize(design)
  const diff = new Set(changed(d))
  const any = (...keys) => keys.some((k) => diff.has(k))
  const lines = []
  const add = (name, value) => lines.push(`--mb-${name}: ${value};`)
  if (any('canvasL', 'canvasD')) add('canvas', pair(d, 'canvas'))
  if (any('surfaceL', 'surfaceD')) add('surface', pair(d, 'surface'))
  if (any('textL', 'textD')) add('ink', pair(d, 'text'))
  if (any('textL', 'textD', 'canvasL', 'canvasD')) {
    add('muted', `light-dark(${mix(d.textL, d.canvasL, 0.36)}, ${mix(d.textD, d.canvasD, 0.36)})`)
    add('cta-bg', 'var(--mb-ink)')
    add('cta-fg', 'light-dark(var(--mb-surface), var(--mb-canvas))')
  }
  if (any('accentL', 'accentD', 'canvasL', 'canvasD', 'surfaceL', 'surfaceD', 'textL', 'textD')) {
    const [tl, td] = accentText(d)
    if (any('accentL', 'accentD')) {
      add('accent', pair(d, 'accent'))
      add('accent-secondary', `light-dark(${d.accentL}, ${d.accentD})`)
    }
    add('accent-text', `light-dark(${tl}, ${td})`)
  }
  if (any('lineL', 'lineD', 'lineAlphaL', 'lineAlphaD')) add('line', `light-dark(${hexA(d.lineL, d.lineAlphaL)}, ${hexA(d.lineD, d.lineAlphaD)})`)
  for (const role of Object.keys(ROLES)) {
    const family = role === 'display' ? 'display' : role === 'body' ? 'sans' : 'mono'
    if (diff.has(`${role}Face`)) add(family, FACES[d[`${role}Face`]].css)
    if (diff.has(`${role}Size`)) add(`${role}-scale`, d[`${role}Size`] / 100)
    if (diff.has(`${role}Weight`)) add(`${role === 'meta' ? 'mono' : role}-weight`, d[`${role}Weight`])
    if (diff.has(`${role}Leading`)) add(`${role === 'meta' ? 'mono' : role}-leading`, d[`${role}Leading`] / 100)
    if (diff.has(`${role}Tracking`)) add(`${role}-tracking`, `${d[`${role}Tracking`] / 1000}em`)
  }
  if (diff.has('measure')) add('measure', `${d.measure}ch`)
  if (diff.has('margin')) {
    const m = d.margin / 100
    add('gutter', `clamp(${Math.round(20 * m)}px, ${+(3.4 * m).toFixed(2)}vw, ${Math.round(48 * m)}px)`)
  }
  if (diff.has('gap')) for (const n of SPACE) add(`space-${n}`, `${Math.round(n * 4 * d.gap / 100)}px`)
  if (diff.has('pad')) add('pad', `${d.pad}px`)
  if (diff.has('row')) add('row', `${d.row}px`)
  if (diff.has('radius')) add('card-radius', `${d.radius}px`)
  if (diff.has('stroke')) add('stroke', `${d.stroke}px`)
  if (any('stroke', 'lineL', 'lineD', 'lineAlphaL', 'lineAlphaD')) add('hairline', 'var(--mb-stroke) solid var(--mb-line)')
  if (diff.has('elevation')) add('shadow', SHADOWS[d.elevation])
  if (diff.has('button')) add('pill-radius', d.button >= 25 ? '9999px' : `${d.button}px`)
  if (diff.has('size')) add('tap', `${d.size}px`)
  if (diff.has('press')) add('press-scale', +(1 - d.press / 100).toFixed(3))
  if (diff.has('timing')) {
    add('tint-time', ms(d.timing * 0.75))
    add('press-time', ms(d.timing))
    add('lift-time', ms(d.timing * 1.375))
    add('drawer-time', ms(d.timing * 1.75))
  }
  if (diff.has('intensity')) add('field-intensity', d.intensity / 100)
  if (any('cell')) add('field-cell', `${d.cell * 4}px`)
  if (any('dot')) add('field-dot', d.dot / 100)
  return lines
}
export function css(design, selector = ':root') {
  const lines = cssLines(design)
  const body = lines.length ? lines.map((l) => `  ${l}`).join('\n') : '  /* Manaburn defaults: nothing to override. */'
  return `${selector} {\n${body}\n}\n`
}

/** Segment spring for a design: leading edge at the stiffness, trailing at half. */
export const springFor = (design) => ({ leadingK: design.stiffness, trailingK: Math.round(design.stiffness / 2), dampingRatio: design.damping / 100 })

/** The field's form for a view: the page's own unless a form is chosen. */
export const formFor = (design, view) => (design.form === 'auto' ? VIEWS[view]?.form ?? 'organic' : design.form)

/** Field parameters for `mountField().tune()`. */
export function fieldFor(design, view) {
  const d = normalize(design)
  const accent = !(d.accentL === DEFAULTS.accentL && d.accentD === DEFAULTS.accentD)
  return {
    form: formFor(d, view),
    texture: d.texture,
    cell: d.cell,
    dot: d.dot / 100,
    count: d.count,
    speed: d.speed / 100,
    balance: d.balance / 100,
    calm: d.calm,
    lens: d.lens / 100,
    lensReach: d.lensReach / 100,
    ripple: d.ripple / 100,
    rippleReach: d.rippleReach / 100,
    colors: {
      canvas: [d.canvasL, d.canvasD],
      // Dark ink in the field is a quieter slate unless the text color is tuned.
      ink: [d.textL, d.textD === DEFAULTS.textD && d.canvasD === DEFAULTS.canvasD ? '#8F99A6' : mix(d.textD, d.canvasD, 0.35)],
      accent: accent ? [d.accentL, d.accentD] : null,
    },
  }
}

/** Values another product can adopt: the CSS overrides plus the non-CSS choices. */
export function exportJSON(design) {
  const d = normalize(design)
  const field = fieldFor(d, DEFAULT_VIEW)
  delete field.form
  return JSON.stringify({
    manaburn: Object.fromEntries(changed(d).map((k) => [k, d[k]])),
    css: cssLines(d),
    springs: { segment: springFor(d) },
    field: { ...field, form: d.form },
  }, null, 2)
}

// ---- Session ---------------------------------------------------------------------
// `start` is where this variation began (defaults or a shared link), `edits`
// is the variation, `comparing` only changes what is shown, `undo` holds the
// edits a bulk reset replaced, and `theme` is non-null only while viewing a
// shared link (scoping the link's theme without touching saved `manaburn.theme`).
export function session(start = DEFAULTS, edits = start, view = DEFAULT_VIEW, theme = null) {
  return {
    start: normalize(start),
    edits: normalize(edits),
    comparing: false,
    view: Object.hasOwn(VIEWS, view) ? view : DEFAULT_VIEW,
    undo: null,
    theme: THEMES.includes(theme) ? theme : null,
  }
}
export const shown = (state) => (state.comparing ? state.start : state.edits)

export function reduce(state, action) {
  switch (action.type) {
    case 'edit': {
      const value = coerce(action.key, action.value)
      if (value === undefined || state.comparing) return state
      return { ...state, edits: normalize({ ...state.edits, [action.key]: value }) }
    }
    case 'set': {
      // Several settings at once (an accent preset, a look); invalid ones are ignored.
      if (state.comparing) return state
      const edits = { ...state.edits }
      for (const [key, value] of Object.entries(action.values ?? {})) {
        const v = coerce(key, value)
        if (v !== undefined) edits[key] = v
      }
      const next = normalize(edits)
      return same(next, state.edits) ? state : { ...state, edits: next, undo: action.undoable ? state.edits : state.undo }
    }
    case 'reset': {
      // One setting, one group, or everything (action.key / action.group / neither).
      const keys = action.key ? [action.key] : action.group ? keysIn(action.group) : KEYS
      if (!keys.every((k) => Object.hasOwn(SCHEMA, k))) return state
      const edits = { ...state.edits }
      for (const k of keys) edits[k] = DEFAULTS[k]
      const next = normalize(edits)
      if (same(next, state.edits)) return { ...state, comparing: false }
      return { ...state, edits: next, comparing: false, undo: keys.length > 1 ? state.edits : state.undo }
    }
    case 'undo':
      return state.undo ? { ...state, edits: state.undo, undo: null, comparing: false } : state
    case 'compare':
      return { ...state, comparing: action.on ?? !state.comparing }
    case 'view':
      return Object.hasOwn(VIEWS, action.view) ? { ...state, view: action.view } : state
    default:
      return state
  }
}

// ---- Persistence -------------------------------------------------------------------
export const STORE_KEY = 'manaburn.kit'
// A saved design is v2 settings, or a first-preview design ({ accent, type, … })
// when the session predates the version mark.
function revive(saved, v2) {
  if (!saved || typeof saved !== 'object') return null
  if (v2) return normalize(saved)
  return fromLegacy((k) => saved[k]) ?? normalize({})
}
/** The saved session, or a fresh one when storage is empty, corrupt or blocked. */
export function load(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(STORE_KEY) ?? 'null')
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const v2 = saved.v === 2
      const start = revive(saved.start, v2) ?? DEFAULTS
      return session(start, revive(saved.edits, v2) ?? start, saved.view)
    }
  } catch {
    // Fall through to defaults.
  }
  return session()
}
export function save(storage, state) {
  try {
    storage?.setItem(STORE_KEY, JSON.stringify({ v: 2, view: state.view, start: state.start, edits: state.edits }))
  } catch {
    // Private modes may refuse; the tab keeps working.
  }
}

/** Opening the page or navigating to a hash: a shared link carries its own
    design, view and theme (System when omitted); bare `#kit` resumes saved state. */
export function open(hash, storage) {
  const { design, view, theme } = decode(hash)
  if (design) return session(design, design, view ?? DEFAULT_VIEW, theme ?? 'system')
  if (theme) return session(DEFAULTS, DEFAULTS, view ?? DEFAULT_VIEW, theme)
  const resumed = load(storage)
  if (view) return { ...resumed, view, theme: 'system' }
  return resumed
}

/** An env adapter for `createTheme()` that scopes a shared link's preference
    in memory so `src/theme.mjs` stays the sole theme owner without touching
    saved `manaburn.theme` or reacting to cross-tab storage writes. */
export function linkThemeEnv(initial, env = globalThis.window) {
  let value = initial === 'light' || initial === 'dark' ? initial : null
  const localStorage = {
    getItem: () => value,
    setItem: (_, next) => { value = next },
    removeItem: () => { value = null },
  }
  return {
    document: env.document,
    localStorage,
    matchMedia: (q) => env.matchMedia(q),
    addEventListener() {},
    removeEventListener() {},
  }
}
