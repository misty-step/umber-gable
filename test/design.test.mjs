import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ACCENTS, DEFAULTS, SCHEMA, STORE_KEY, css, decode, encode, exportJSON, load, normalize, open, reduce, save, session, shown,
} from '../kit/design.mjs'

const variation = { ...DEFAULTS, accent: 'moss', type: 120, density: 'compact', shape: 'square', press: 'deep', spring: 'bouncy', texture: 'hatch', pointer: 'ripple', intensity: 40 }
const memory = (initial = {}) => {
  const data = new Map(Object.entries(initial))
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) }
}

test('a share link reproduces every design choice and nothing else', () => {
  const hash = encode(variation)
  assert.match(hash, /^#kit\?/)
  assert.deepEqual(decode(hash), variation)
  for (const [key, rule] of Object.entries(SCHEMA)) {
    const values = rule.kind === 'choice' ? rule.values : [rule.min, rule.max]
    for (const value of values) assert.equal(decode(encode({ ...DEFAULTS, [key]: value }))?.[key] ?? DEFAULTS[key], value, key)
  }
  assert.equal(encode(DEFAULTS), '#kit', 'the defaults need no parameters')
  assert.equal(decode('#kit'), null)
  assert.equal(decode(''), null)
  const leaked = encode({ ...variation, q: 'secret search', query: 'x' })
  assert.doesNotMatch(leaked, /secret|q=|query/)
  assert.deepEqual([...new URLSearchParams(leaked.slice(5)).keys()].sort(), Object.keys(SCHEMA).sort())
})

test('decoding a hostile or stale link keeps only valid choices', () => {
  assert.deepEqual(decode('#kit?accent=%3Cscript%3E&type=999&intensity=-4&shape=pill&q=hello&density=airy'), {
    ...DEFAULTS, type: 130, density: 'airy',
  })
  assert.deepEqual(decode('#kit?type=1e3&intensity=33'), { ...DEFAULTS, intensity: 35 })
  assert.deepEqual(decode('#kit?type=97'), { ...DEFAULTS, type: 95 })
  assert.equal(decode('#kit?q=only-form-input'), null)
  assert.deepEqual(normalize({ accent: 'constructor', texture: '__proto__' }), DEFAULTS)
})

test('the applied and exported CSS overrides the system roles for each choice', () => {
  const out = css(variation, '.app')
  assert.ok(out.startsWith('.app {\n'))
  assert.ok(out.includes(`--mb-accent: light-dark(${ACCENTS.moss.light}, ${ACCENTS.moss.dark});`))
  assert.ok(out.includes('--mb-type-scale: 1.2;'))
  assert.ok(out.includes('--mb-space-4: 12px;'))
  assert.ok(out.includes('--mb-pill-radius: 4px;'))
  assert.ok(out.includes('--mb-press-scale: 0.93;'))
  assert.ok(out.includes('--mb-field-intensity: 0.4;'))
  for (const [id, accent] of Object.entries(ACCENTS)) {
    assert.ok(css({ ...DEFAULTS, accent: id }).includes(`--mb-accent-text: light-dark(${accent.text[0]}, ${accent.text[1]});`), id)
  }
  assert.ok(css(DEFAULTS).includes('--mb-space-4: 16px;'))
  assert.ok(css(DEFAULTS).includes('--mb-pill-radius: 9999px;'))
  const json = JSON.parse(exportJSON(variation))
  assert.deepEqual(json.manaburn, variation)
  assert.deepEqual(json.field, { texture: 'hatch', pointer: 'ripple', intensity: 0.4 })
  assert.equal(json.springs.segment.dampingRatio, 0.3)
  assert.ok(out.includes(`--mb-accent-text: light-dark(${ACCENTS.moss.text[0]}, ${ACCENTS.moss.text[1]});`))
})

test('every accent keeps 3:1 for marks and large type, and its text role 4.5:1, on paper and slate', () => {
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  for (const [id, { light, dark, text }] of Object.entries(ACCENTS)) {
    for (const paper of ['#ECE7DB', '#F3EFE5']) assert.ok(ratio(light, paper) >= 3, `${id} light ${ratio(light, paper)}`)
    for (const slate of ['#0E1115', '#13171C']) assert.ok(ratio(dark, slate) >= 3, `${id} dark ${ratio(dark, slate)}`)
    for (const paper of ['#ECE7DB', '#F3EFE5']) assert.ok(ratio(text[0], paper) >= 4.5, `${id} light text ${ratio(text[0], paper)}`)
    for (const slate of ['#0E1115', '#13171C']) assert.ok(ratio(text[1], slate) >= 4.5, `${id} dark text ${ratio(text[1], slate)}`)
  }
})

test('comparing shows the starting point without losing edits', () => {
  let s = session()
  s = reduce(s, { type: 'edit', key: 'accent', value: 'plum' })
  s = reduce(s, { type: 'edit', key: 'type', value: 115 })
  const edits = s.edits
  s = reduce(s, { type: 'compare' })
  assert.equal(s.comparing, true)
  assert.deepEqual(shown(s), DEFAULTS)
  assert.equal(reduce(s, { type: 'edit', key: 'accent', value: 'moss' }), s, 'edits are frozen while comparing')
  s = reduce(s, { type: 'compare' })
  assert.deepEqual(shown(s), edits)
  assert.deepEqual(shown(s), { ...DEFAULTS, accent: 'plum', type: 115 })
  s = reduce(s, { type: 'edit', key: 'accent', value: 'not-a-colour' })
  assert.equal(s.edits.accent, 'plum')
})

test('a shared design is the starting point; reset restores defaults', () => {
  const opened = open(encode(variation), memory())
  assert.deepEqual(opened.start, variation)
  assert.deepEqual(opened.edits, variation)
  let s = reduce(opened, { type: 'edit', key: 'accent', value: 'ochre' })
  s = reduce(s, { type: 'compare', on: true })
  assert.deepEqual(shown(s), variation)
  s = reduce(s, { type: 'reset' })
  assert.equal(s.comparing, false)
  assert.deepEqual(s.edits, DEFAULTS)
  assert.deepEqual(s.start, variation, 'the starting point survives reset')
})

test('edits persist across reloads, and a shared link wins over saved edits', () => {
  const storage = memory()
  let s = reduce(session(), { type: 'edit', key: 'shape', value: 'soft' })
  s = reduce(s, { type: 'compare', on: true })
  save(storage, s)
  const reloaded = load(storage)
  assert.deepEqual(reloaded.edits, { ...DEFAULTS, shape: 'soft' })
  assert.deepEqual(reloaded.start, DEFAULTS)
  assert.equal(reloaded.comparing, false)
  assert.deepEqual(open('#kit', storage).edits, { ...DEFAULTS, shape: 'soft' })
  assert.deepEqual(open('#kit?accent=moss', storage).edits, { ...DEFAULTS, accent: 'moss' })
  assert.doesNotMatch(storage.data.get(STORE_KEY), /comparing/)
})

test('corrupt, hostile or blocked storage falls back to defaults', () => {
  for (const raw of ['{', 'null', '42', '"x"', JSON.stringify({ edits: { accent: 'nope', type: 'x' } })]) {
    assert.deepEqual(load(memory({ [STORE_KEY]: raw })).edits, DEFAULTS, raw)
  }
  const blocked = { getItem() { throw new DOMException('no', 'SecurityError') }, setItem() { throw new DOMException('no', 'QuotaExceededError') } }
  assert.deepEqual(load(blocked), session())
  assert.doesNotThrow(() => save(blocked, session()))
  assert.deepEqual(load(undefined), session())
})
