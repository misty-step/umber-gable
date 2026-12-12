/**
 * The playground's design state: which choices exist, how they become CSS
 * custom properties, how they travel in a link, how they persist, and how a
 * variation is compared with its starting point. Pure; no DOM.
 */

// `light`/`dark` are the accent for marks, rules, focus and large display type
// (>= 3:1); `text` is the same hue for small text (>= 4.5:1 on paper and slate).
export const ACCENTS = Object.freeze({
  vermilion: { label: 'Vermilion', light: '#D23F1E', dark: '#E85B3A', text: ['#BB381B', '#E85B3A'] },
  ultramarine: { label: 'Ultramarine', light: '#2F4FC4', dark: '#7EA2FF', text: ['#2F4FC4', '#7EA2FF'] },
  moss: { label: 'Moss', light: '#4A6A26', dark: '#9CBF6A', text: ['#4A6A26', '#9CBF6A'] },
  ochre: { label: 'Ochre', light: '#946500', dark: '#E0A93B', text: ['#8A5E00', '#E0A93B'] },
  plum: { label: 'Plum', light: '#8A3A78', dark: '#D98CC6', text: ['#8A3A78', '#D98CC6'] },
})
const DENSITY = { compact: 0.75, regular: 1, airy: 1.3 }
const SHAPES = { pill: ['9999px', '16px'], soft: ['12px', '12px'], square: ['4px', '6px'] }
const PRESS = { soft: 0.985, firm: 0.97, deep: 0.93 }
export const SPRINGS = Object.freeze({
  calm: { leadingK: 90, trailingK: 60, dampingRatio: 1 },
  lively: { leadingK: 520, trailingK: 260, dampingRatio: 0.78 },
  bouncy: { leadingK: 300, trailingK: 220, dampingRatio: 0.3 },
})
const SPACE = [1, 2, 3, 4, 5, 6, 8, 12]

const choice = (values) => ({ kind: 'choice', values: Object.keys(values) })
const range = (min, max, step) => ({ kind: 'range', min, max, step })
export const SCHEMA = Object.freeze({
  accent: choice(ACCENTS),
  type: range(85, 130, 5),
  density: choice(DENSITY),
  shape: choice(SHAPES),
  press: choice(PRESS),
  spring: choice(SPRINGS),
  texture: choice({ halftone: 1, dots: 1, hatch: 1, off: 1 }),
  pointer: choice({ still: 1, lens: 1, ripple: 1 }),
  intensity: range(0, 100, 5),
})
export const DEFAULTS = Object.freeze({
  accent: 'vermilion', type: 100, density: 'regular', shape: 'pill', press: 'firm',
  spring: 'lively', texture: 'halftone', pointer: 'lens', intensity: 100,
})
const KEYS = Object.keys(SCHEMA)

/** Coerce one value, or undefined when it is not a valid choice. */
export function coerce(key, value) {
  const rule = SCHEMA[key]
  if (!rule) return undefined
  if (rule.kind === 'choice') return rule.values.includes(value) ? value : undefined
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  if (!Number.isFinite(n)) return undefined
  const stepped = Math.round((n - rule.min) / rule.step) * rule.step + rule.min
  return Math.min(rule.max, Math.max(rule.min, stepped))
}

/** A complete design: every known key, valid values only, defaults elsewhere. */
export function normalize(input) {
  const design = { ...DEFAULTS }
  if (input && typeof input === 'object') {
    for (const key of KEYS) {
      const value = coerce(key, input[key])
      if (value !== undefined) design[key] = value
    }
  }
  return design
}

export const same = (a, b) => KEYS.every((key) => a[key] === b[key])

/** `#kit` plus only the choices that differ from the defaults. */
export function encode(design) {
  const params = new URLSearchParams()
  for (const key of KEYS) if (design[key] !== DEFAULTS[key]) params.set(key, String(design[key]))
  const query = params.toString()
  return query ? `#kit?${query}` : '#kit'
}

/** The design a `#kit?…` hash describes, or null when it carries none. */
export function decode(hash) {
  const match = /^#kit\?(.*)$/.exec(hash ?? '')
  if (!match) return null
  const params = new URLSearchParams(match[1])
  const found = {}
  for (const key of KEYS) if (params.has(key)) found[key] = params.get(key)
  return Object.keys(found).length ? normalize(found) : null
}

/** Custom properties for `selector`; the same text is applied live and exported. */
export function css(design, selector = ':root') {
  const accent = ACCENTS[design.accent]
  const m = DENSITY[design.density]
  const [pill, card] = SHAPES[design.shape]
  const lines = [
    `--mb-accent: light-dark(${accent.light}, ${accent.dark});`,
    `--mb-accent-text: light-dark(${accent.text[0]}, ${accent.text[1]});`,
    `--mb-type-scale: ${design.type / 100};`,
    ...SPACE.map((n) => `--mb-space-${n}: ${Math.round(n * 4 * m)}px;`),
    `--mb-pill-radius: ${pill};`,
    `--mb-card-radius: ${card};`,
    `--mb-press-scale: ${PRESS[design.press]};`,
    `--mb-field-intensity: ${design.intensity / 100};`,
  ]
  return `${selector} {\n${lines.map((line) => `  ${line}`).join('\n')}\n}\n`
}

/** Values another product can adopt: the CSS overrides plus the non-CSS choices. */
export function exportJSON(design) {
  return JSON.stringify({
    manaburn: normalize(design),
    springs: { segment: SPRINGS[design.spring] },
    field: { texture: design.texture, pointer: design.pointer, intensity: design.intensity / 100 },
  }, null, 2)
}

// Compare session: `start` is where this variation began (defaults or a shared
// link), `edits` is the variation, and `comparing` only changes what is shown.
export function session(start = DEFAULTS, edits = start) {
  return { start: normalize(start), edits: normalize(edits), comparing: false }
}
export function shown(state) {
  return state.comparing ? state.start : state.edits
}
export function reduce(state, action) {
  switch (action.type) {
    case 'edit': {
      const value = coerce(action.key, action.value)
      if (value === undefined || state.comparing) return state
      return { ...state, edits: { ...state.edits, [action.key]: value } }
    }
    case 'compare':
      return { ...state, comparing: action.on ?? !state.comparing }
    case 'reset':
      return { ...state, edits: { ...DEFAULTS }, comparing: false }
    default:
      return state
  }
}

export const STORE_KEY = 'manaburn.kit'
/** The saved session, or a fresh one when storage is empty, corrupt or blocked. */
export function load(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(STORE_KEY) ?? 'null')
    if (saved && typeof saved === 'object') return session(saved.start, saved.edits)
  } catch {
    // Fall through to defaults.
  }
  return session()
}
export function save(storage, state) {
  try {
    storage?.setItem(STORE_KEY, JSON.stringify({ start: state.start, edits: state.edits }))
  } catch {
    // Private modes may refuse; the tab keeps working.
  }
}

/** Opening the page: a shared link starts a fresh variation; otherwise resume. */
export function open(hash, storage) {
  const linked = decode(hash)
  return linked ? session(linked) : load(storage)
}
