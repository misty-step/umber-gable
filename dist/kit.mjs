import { mountField } from './src/field.mjs'
import { runSprings, snapSpring, spring, stepSpring } from './src/springs.mjs'
import { createTheme } from './src/theme.mjs'
import {
  ACCENTS, DEFAULTS, FACES, GROUPS, KEYS, ROLES, SCHEMA, VIEWS, changed, contrast, css, encode, exportJSON, fieldFor,
  isKitHash, keysIn, linkThemeEnv, mix, open, reduce, save, shown, springFor, weightsFor, accentText,
} from './design.mjs'
import { SKILLS, highlight, search } from './skills.mjs'
import { STATUS, counts, detail, inbox, reduceInbox, visible } from './inbox.mjs'
import { COLUMNS, reduceTable, rows as ledgerRows, table, totals } from './ledger.mjs'
import { MODELS, SETTINGS_DEFAULTS, validate } from './settings.mjs'

const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}
// Icons clone the theme button's drawn <svg><use> and point it at another symbol.
const icon = (id) => {
  const svg = $('#theme svg').cloneNode(true)
  svg.firstElementChild.setAttribute('href', `#i-${id}`)
  return svg
}
const motion = matchMedia('(prefers-reduced-motion: reduce)')
// Paint a value every frame without style attributes: a paused animation with
// two identical keyframes holds exactly that frame.
function pin(node) {
  let anim
  return {
    set(frame) {
      if (anim) anim.effect.setKeyframes([frame, frame])
      else {
        anim = node.animate([frame, frame], { duration: 1000, fill: 'both' })
        anim.pause()
        anim.currentTime = 0
      }
    },
    clear() {
      anim?.cancel()
      anim = undefined
    },
  }
}
const storage = (() => { try { return localStorage } catch { return undefined } })()
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// ---- State --------------------------------------------------------------------
let state = open(location.hash, storage)
let theme = createTheme(state.theme === null ? window : linkThemeEnv(state.theme, window))
let resolved = theme.resolved
const shareHash = () => encode(state.edits, state.view, theme.preference)
function syncHash() {
  const next = state.theme === null ? '#kit' : shareHash()
  if (location.hash !== next) history.replaceState(null, '', next)
}
syncHash()
if (state.theme === null) save(storage, state)

// One constructed sheet carries the shown design for the page and field only;
// the panel keeps the package defaults. CSSOM, not style attributes.
const sheet = new CSSStyleSheet()
const kitSheet = new CSSStyleSheet()
kitSheet.replaceSync(Object.entries(ACCENTS).map(([id, c]) => `.kc-swatch[data-accent='${id}'] { --swatch: light-dark(${c.light}, ${c.dark}); }`).join('\n'))
document.adoptedStyleSheets = [...document.adoptedStyleSheets, kitSheet, sheet]

const kit = $('#kit')
const stage = $('#stage')
const panel = $('#panel')
const fieldBox = $('.mb-field')
const note = $('#note')
const undoButton = $('#undo')
let noteTimer
function say(text, { undo = false } = {}) {
  note.textContent = text
  undoButton.hidden = !undo
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.textContent = ''; undoButton.hidden = true }, undo ? 9000 : 4000)
}
const toast = $('#toast')
let toastTimer
function example(text) {
  toast.textContent = text
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 3200)
}

function dispatch(action) {
  const before = state
  state = reduce(state, action)
  if (state !== before) {
    if (state.theme === null) save(storage, state)
    syncHash()
  }
  render(before)
}

// ---- Panel: generated from the schema -----------------------------------------
const TABS = [['page', 'Page'], ['color', 'Color'], ['type', 'Type'], ['space', 'Space'], ['buttons', 'Buttons'], ['field', 'Field'], ['share', 'Share']]
const tabsBox = $('#tabs')
const body = $('#kp-body')
const tabButtons = {}
const tabPanels = {}
let activeTab = 'page'
for (const [id, label] of TABS) {
  const button = el('button', 'kp-tab', label)
  Object.assign(button, { type: 'button', id: `tab-${id}` })
  button.setAttribute('role', 'tab')
  button.setAttribute('aria-controls', `tp-${id}`)
  button.addEventListener('click', () => showTab(id))
  tabsBox.append(button)
  tabButtons[id] = button
  const section = el('section', 'kp-panel')
  section.id = `tp-${id}`
  section.setAttribute('role', 'tabpanel')
  section.setAttribute('aria-labelledby', `tab-${id}`)
  body.append(section)
  tabPanels[id] = section
}
tabsBox.addEventListener('keydown', (event) => {
  const ids = TABS.map(([id]) => id)
  const i = ids.indexOf(activeTab)
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[event.key]
  if (next == null) return
  event.preventDefault()
  showTab(ids[(next + ids.length) % ids.length], true)
})
function showTab(id, focus = false) {
  activeTab = id
  for (const [tid, button] of Object.entries(tabButtons)) {
    button.setAttribute('aria-selected', String(tid === id))
    button.tabIndex = tid === id ? 0 : -1
    tabPanels[tid].hidden = tid !== id
  }
  if (focus) tabButtons[id].focus()
}

const fmt = (key, v) => {
  const rule = SCHEMA[key]
  if (key === 'button') return v >= 25 ? 'Pill' : `${v} px`
  if (key === 'elevation') return ['Flat', 'Low', 'Raised', 'High'][v]
  if (key === 'balance') return v === 0 ? 'Even' : v < 0 ? `Ink ${-v}` : `Accent ${v}`
  if (key === 'count') return String(v)
  if (key === 'stiffness') return `k ${v}`
  if (key === 'damping') return `ζ ${(v / 100).toFixed(2)}`
  if (rule.unit === 'em') return `${(v / rule.scale).toFixed(3)} em`
  if (rule.unit === '×') return `${(v / rule.scale).toFixed(2)}×`
  return `${v}${rule.unit ? (rule.unit === '%' ? '%' : ` ${rule.unit}`) : ''}`
}
const controls = {}
function resetButton(key, label) {
  const button = el('button', 'kc-reset')
  button.type = 'button'
  button.setAttribute('aria-label', `Reset ${label} to ${fmt(key, DEFAULTS[key]) ?? DEFAULTS[key]}`)
  button.append(icon('reset'))
  button.addEventListener('click', () => {
    dispatch({ type: 'reset', key })
    say(`${label} back to ${typeof DEFAULTS[key] === 'string' && SCHEMA[key].kind === 'color' ? DEFAULTS[key] : fmt(key, DEFAULTS[key])}.`)
  })
  return button
}
function rangeControl(key) {
  const rule = SCHEMA[key]
  const box = el('div', 'kc')
  box.dataset.key = key
  const top = el('div', 'kc-top')
  const label = el('label', null, rule.label.replace(/^(Display|Body|Metadata) /, ''))
  label.htmlFor = `k-${key}`
  const output = el('output')
  output.htmlFor = `k-${key}`
  const reset = resetButton(key, rule.label)
  top.append(label, output, reset)
  const input = el('input')
  Object.assign(input, { type: 'range', id: `k-${key}`, name: key, min: rule.min, max: rule.max, step: rule.step })
  input.addEventListener('input', () => dispatch({ type: 'edit', key, value: Number(input.value) }))
  const why = el('p', 'kc-why')
  why.hidden = true
  box.append(top, input, why)
  controls[key] = { box, input, output, reset, why }
  return box
}
function choiceControl(key, labels = SCHEMA[key].labels ?? {}) {
  const rule = SCHEMA[key]
  const box = el('fieldset', 'kc')
  box.dataset.key = key
  const legend = el('legend', 'kc-top')
  const reset = resetButton(key, rule.label)
  const output = el('output')
  legend.append(el('span', 'kc-label', rule.label.replace(/^(Display|Body|Metadata) /, '')), output, reset)
  const track = el('div', `kit-choices${rule.values.length > 4 ? ' is-wrap' : ''}`)
  const radios = []
  for (const value of rule.values) {
    const option = el('label')
    const input = el('input')
    Object.assign(input, { type: 'radio', name: `k-${key}`, value: String(value) })
    input.addEventListener('change', () => dispatch({ type: 'edit', key, value }))
    option.append(input, el('span', null, labels[value] ?? String(value)))
    track.append(option)
    radios.push(input)
  }
  const why = el('p', 'kc-why')
  why.hidden = true
  box.append(legend, track, why)
  controls[key] = { box, radios, output, reset, why }
  return box
}
function colorControl(key) {
  const rule = SCHEMA[key]
  const box = el('div', 'kc')
  box.dataset.key = key
  const top = el('div', 'kc-top')
  const label = el('label', null, rule.label)
  label.htmlFor = `k-${key}`
  const reset = resetButton(key, `${rule.label} (${rule.theme})`)
  top.append(label, el('output'), reset)
  const row = el('div', 'kc-color')
  const input = el('input')
  Object.assign(input, { type: 'color', id: `k-${key}`, name: key })
  input.addEventListener('input', () => dispatch({ type: 'edit', key, value: input.value }))
  const hexInput = el('input', 'kc-hex')
  Object.assign(hexInput, { type: 'text', spellcheck: false, autocomplete: 'off', maxLength: 7 })
  hexInput.setAttribute('aria-label', `${rule.label} hex value`)
  hexInput.addEventListener('change', () => {
    const v = hexInput.value.trim()
    const ok = /^#?[0-9a-f]{6}$/i.test(v)
    hexInput.setAttribute('aria-invalid', String(!ok))
    if (ok) dispatch({ type: 'edit', key, value: v })
    else say('Use six hex digits, like #D23F1E.')
  })
  row.append(input, hexInput)
  const meter = el('p', 'kc-contrast')
  meter.setAttribute('aria-live', 'polite')
  box.append(top, row, meter)
  controls[key] = { box, input, hexInput, reset, meter, output: top.querySelector('output') }
  return box
}
const controlFor = (key) => (SCHEMA[key].kind === 'range' ? rangeControl(key) : SCHEMA[key].kind === 'color' ? colorControl(key) : choiceControl(key))
function groupReset(group) {
  const button = el('button', 'kp-btn kp-group-reset', `Reset ${GROUPS[group].toLowerCase()}`)
  button.type = 'button'
  button.addEventListener('click', () => {
    dispatch({ type: 'reset', group })
    say(`${GROUPS[group]} reset.`, { undo: Boolean(state.undo) })
  })
  return button
}

// Page tab: views, the two original looks, find controls, focus.
{
  const p = tabPanels.page
  const views = el('div', 'kp-views')
  const byProduct = {}
  for (const [id, v] of Object.entries(VIEWS)) (byProduct[v.product] ??= []).push([id, v])
  for (const [product, list] of Object.entries(byProduct)) {
    const group = el('div')
    const wrap = el('section')
    wrap.append(el('p', null, product), group)
    for (const [id, v] of list) {
      const button = el('button', 'kp-view', v.label)
      button.type = 'button'
      button.dataset.view = id
      button.addEventListener('click', (event) => go(id, event.currentTarget))
      group.append(button)
    }
    views.append(wrap)
  }
  const looks = el('div', 'kp-row')
  for (const [view, mode, label] of [['studio', 'light', 'Studio original'], ['advisory', 'dark', 'Advisory original']]) {
    const button = el('button', 'kp-btn', label)
    button.type = 'button'
    button.addEventListener('click', (event) => {
      const had = changed(state.edits).length > 0
      dispatch({ type: 'set', values: { ...DEFAULTS }, undoable: had })
      themeOrigin = center(event.currentTarget)
      theme.set(mode)
      themeOrigin = null
      go(view, event.currentTarget)
      say(`${label}: the live ${VIEWS[view].label} look in ${mode === 'light' ? 'Light' : 'Dark'}.`, { undo: had })
    })
    looks.append(button)
  }
  const pick = el('button', 'kp-btn', 'Find controls for an element')
  pick.type = 'button'
  pick.id = 'pick'
  pick.addEventListener('click', () => startPick())
  p.append(
    views,
    el('h2', 'kp-sub', 'Original looks'), el('p', 'kp-hint', 'Recall the live pages exactly. Your edits stay one Undo away.'), looks,
    el('h2', 'kp-sub', 'Where does a change land?'), el('p', 'kp-hint', 'Hover or focus any control to trace what it changes on the page, or pick an element to jump to its controls.'), pick,
  )
}
// Color tab: presets, then canvas, surface, text, accent and divider for the theme showing.
{
  const p = tabPanels.color
  const themeHint = el('p', 'kp-hint')
  themeHint.id = 'color-theme'
  const presets = el('fieldset', 'kc')
  presets.dataset.key = 'accentL'
  const legend = el('legend', 'kc-top')
  legend.append(el('span', 'kc-label', 'Accent presets'))
  const swatches = el('div', 'kc-swatches')
  for (const [id, accent] of Object.entries(ACCENTS)) {
    const label = el('label', 'kc-swatch')
    label.dataset.accent = id
    label.title = accent.label
    const input = el('input')
    Object.assign(input, { type: 'radio', name: 'k-accent-preset', value: id })
    input.addEventListener('change', () => dispatch({ type: 'set', values: { accentL: accent.light, accentD: accent.dark } }))
    label.append(input, el('span', 'mb-sr', accent.label))
    swatches.append(label)
  }
  presets.append(legend, swatches)
  p.append(themeHint, presets)
  for (const key of keysIn('color')) p.append(controlFor(key))
  p.append(groupReset('color'))
}
for (const [group, tab] of [['space', 'space'], ['buttons', 'buttons'], ['field', 'field']]) {
  const p = tabPanels[tab]
  if (group === 'field') {
    p.append(el('p', 'kp-hint', 'Shape the background. Page, theme and form are independent.'))
  }
  for (const key of keysIn(group)) p.append(controlFor(key))
  p.append(groupReset(group))
}
{
  const p = tabPanels.type
  for (const [role, label] of Object.entries(ROLES)) {
    p.append(el('h2', 'kp-sub', label))
    for (const prop of ['Face', 'Size', 'Weight', 'Leading', 'Tracking']) {
      const key = `${role}${prop}`
      p.append(prop === 'Face' ? choiceControl(key, { serif: 'Serif', sans: 'Sans', mono: 'Mono' }) : controlFor(key))
    }
  }
  p.append(groupReset('type'))
}
// Share tab: link, export, reset everything.
const linkOut = el('input', 'kp-link-out')
const exportBox = el('pre')
{
  const p = tabPanels.share
  Object.assign(linkOut, { type: 'text', readOnly: true })
  linkOut.setAttribute('aria-label', 'Share link')
  const share = el('button', 'kp-btn is-primary', 'Copy link')
  share.type = 'button'
  share.id = 'share'
  share.addEventListener('click', async () => {
    const ok = await copy(linkOut.value)
    say(ok ? 'Link copied. It carries the view, design and theme only.' : 'Copy blocked by the browser. The link is selected.')
    if (!ok) linkOut.select()
  })
  const copyCss = el('button', 'kp-btn', 'Copy CSS')
  copyCss.type = 'button'
  copyCss.addEventListener('click', async () => say(await copy(css(state.edits)) ? 'CSS copied. Paste it after manaburn.css.' : 'Copy blocked. Select the CSS above.'))
  const copyJson = el('button', 'kp-btn', 'Copy JSON')
  copyJson.type = 'button'
  copyJson.addEventListener('click', async () => say(await copy(exportJSON(state.edits)) ? 'JSON copied: settings, CSS, springs and field.' : 'Copy blocked by the browser.'))
  const resetAll = el('button', 'kp-btn', 'Reset everything')
  resetAll.type = 'button'
  resetAll.id = 'reset'
  resetAll.addEventListener('click', () => {
    dispatch({ type: 'reset' })
    say('Everything back to the Manaburn defaults.', { undo: Boolean(state.undo) })
  })
  const exportWrap = el('div', 'kc kp-export')
  exportWrap.append(exportBox)
  const shareRow = el('div', 'kp-row')
  shareRow.append(share)
  const exportRow = el('div', 'kp-row')
  exportRow.append(copyCss, copyJson)
  p.append(
    el('h2', 'kp-sub', 'Share'), el('p', 'kp-hint', 'Opens this view, design and theme in a fresh browser. No form input or personal data.'), linkOut, shareRow,
    el('h2', 'kp-sub', 'Export'), el('p', 'kp-hint', 'Custom properties that reproduce these changes in any product using manaburn.css.'), exportWrap, exportRow,
    el('h2', 'kp-sub', 'Start over'), resetAll,
  )
}
undoButton.addEventListener('click', () => {
  dispatch({ type: 'undo' })
  say('Edits restored.')
})

// ---- Availability: every unavailable option says why ---------------------------
const webgl = (() => { try { return Boolean(document.createElement('canvas').getContext('webgl2')) } catch { return false } })()
function why(key, d) {
  if (state.comparing) return 'Comparing: showing the starting point. Show edits to tune.'
  if (SCHEMA[key].group === 'field' && key !== 'texture') {
    if (d.texture === 'off') return 'The background is off.'
    const halftoneOnly = ['form', 'count', 'speed', 'balance', 'calm']
    if ((d.texture === 'dots' || d.texture === 'hatch') && halftoneOnly.includes(key)) return key === 'calm' ? 'Only the halftone keeps a quiet area around text.' : 'Only the halftone field has moving forms.'
    if (!webgl && ['form', 'count', 'speed', 'balance', 'calm', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'This browser has no WebGL2, so the halftone is a still pattern.'
    if (d.texture === 'still' && ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'Still holds one frame and ignores the pointer.'
    if (motion.matches && ['speed', 'lens', 'lensReach', 'ripple', 'rippleReach'].includes(key)) return 'Reduced motion is on, so the field holds still.'
    if (key === 'count' && fieldFor(d, state.view).form === 'contours') return 'Contours have no moving forms. Choose Organic to vary them.'
    if (key === 'lensReach' && d.lens === 0) return 'Lens strength is 0.'
    if (key === 'rippleReach' && d.ripple === 0) return 'Ripple strength is 0.'
  }
  if (motion.matches && ['timing', 'stiffness', 'damping'].includes(key)) return 'Reduced motion is on, so transitions and springs snap.'
  return ''
}
const ratio = (a, b) => {
  const r = contrast(a, b)
  const grade = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'large only' : 'too low'
  const span = el('b', r < 3 ? 'is-low' : null, `${r.toFixed(1)}:1 ${grade}`)
  return span
}
function meter(key, d) {
  const t = SCHEMA[key].theme === 'dark' ? 'D' : 'L'
  const m = controls[key].meter
  const canvas = d[`canvas${t}`]
  const surface = d[`surface${t}`]
  const text = d[`text${t}`]
  const base = key.slice(0, -1)
  const parts = []
  if (base === 'canvas') parts.push('Text on canvas ', ratio(text, canvas))
  if (base === 'surface') parts.push('Text on surface ', ratio(text, surface))
  if (base === 'text') parts.push('On canvas ', ratio(text, canvas), ' · surface ', ratio(text, surface))
  if (base === 'accent') {
    const small = accentText(d)[t === 'L' ? 0 : 1]
    parts.push('Large type ', ratio(d[key], canvas), ` · small text uses ${small} `, ratio(small, surface))
  }
  if (base === 'line') parts.push(`Divider on surface ${contrast(mix(surface, d[key], d[`lineAlpha${t}`] / 100), surface).toFixed(1)}:1, a quiet rule`)
  m.replaceChildren(...parts)
}

// ---- Rendering --------------------------------------------------------------------
const dock = $('#dock')
const float = el('div', 'kit-float')
float.hidden = true
document.body.append(float)
let panelOpen = true
function setPanel(openIt, focus = false) {
  panelOpen = openIt
  kit.dataset.panel = openIt ? 'open' : 'hidden'
  float.hidden = openIt
  const toggle = $('#toggle')
  toggle.setAttribute('aria-expanded', String(openIt))
  toggle.setAttribute('aria-label', openIt ? 'Hide controls' : 'Show controls')
  toggle.title = openIt ? 'Hide controls (focus on the page)' : 'Show controls'
  if (openIt) $('.kp-head').append(dock)
  else float.append(dock)
  if (focus) toggle.focus()
  requestAnimationFrame(() => field?.measureCalm(false))
}
$('#toggle').addEventListener('click', () => setPanel(!panelOpen, true))

let field
let lastView = null
function render(before) {
  const design = shown(state)
  sheet.replaceSync(css(design, '.kit-stage, .mb-field') + lensCss(design))
  const diff = new Set(changed(state.edits))
  for (const key of KEYS) {
    const c = controls[key]
    if (!c) continue
    const v = design[key]
    const reason = why(key, design)
    if (c.input && SCHEMA[key].kind === 'range') {
      c.input.value = v
      c.input.disabled = Boolean(reason)
      c.input.setAttribute('aria-valuetext', fmt(key, v))
    }
    if (c.radios) {
      const allowed = key.endsWith('Weight') ? weightsFor(design[key.replace('Weight', 'Face')]) : null
      for (const r of c.radios) {
        r.checked = r.value === String(v)
        r.disabled = Boolean(reason) || (allowed && !allowed.includes(Number(r.value)))
      }
      if (allowed && allowed.length < 3 && !reason) {
        c.why.textContent = `${FACES[design[key.replace('Weight', 'Face')]].label} ships ${allowed.length === 1 ? 'one weight' : `weights ${allowed.join(' and ')}`}.`
        c.why.hidden = false
      } else {
        c.why.textContent = reason
        c.why.hidden = !reason
      }
    } else if (c.why) {
      c.why.textContent = reason
      c.why.hidden = !reason
    }
    if (c.output && SCHEMA[key].kind !== 'color') c.output.textContent = SCHEMA[key].kind === 'choice' ? '' : fmt(key, v)
    if (SCHEMA[key].kind === 'color') {
      c.input.value = v.toLowerCase()
      c.input.disabled = state.comparing
      c.hexInput.disabled = state.comparing
      if (document.activeElement !== c.hexInput) c.hexInput.value = v
      c.hexInput.removeAttribute('aria-invalid')
      meter(key, design)
    }
    c.box.toggleAttribute('data-off', Boolean(reason))
    c.reset.hidden = !diff.has(key) || state.comparing
    if (SCHEMA[key].theme) c.box.hidden = SCHEMA[key].theme !== resolved
  }
  for (const input of $$('input[name=k-accent-preset]')) {
    const a = ACCENTS[input.value]
    input.checked = a.light === design.accentL && a.dark === design.accentD
    input.disabled = state.comparing
  }
  $('#color-theme').textContent = `Editing ${resolved === 'dark' ? 'Dark' : 'Light'} colors. Switch the theme to edit ${resolved === 'dark' ? 'Light' : 'Dark'}.`
  for (const [id, button] of Object.entries(tabButtons)) {
    const dirty = id in GROUPS && keysIn(id).some((k) => diff.has(k))
    const dot = $('.kp-dot', button)
    if (dirty && !dot) button.append(el('span', 'kp-dot'))
    if (!dirty && dot) dot.remove()
    button.setAttribute('aria-label', `${TABS.find(([t]) => t === id)[1]}${dirty ? ', changed' : ''}`)
  }
  const compareButton = $('#compare')
  compareButton.setAttribute('aria-pressed', String(state.comparing))
  compareButton.textContent = state.comparing ? 'Show edits' : 'Compare'
  compareButton.disabled = !state.comparing && changed(state.edits, state.start).length === 0
  compareButton.title = compareButton.disabled ? 'No edits yet to compare' : ''
  linkOut.value = new URL(shareHash(), location.href).href
  exportBox.textContent = css(state.edits)
  renderView(before)
  applyField(design)
  placeSegment(!before || before.view === state.view)
  requestAnimationFrame(() => field?.measureCalm(false))
}
// The CSS lens and ripple for the dots and hatch textures follow the same strength and reach.
const lensCss = (d) => `.mb-field { --k-lens: ${Math.round(320 * d.lensReach / 100)}px; --k-lens-o: ${Math.min(1, d.lens / 100)}; --k-ripple: ${Math.round(360 * d.rippleReach / 100)}px; --k-ripple-o: ${Math.min(1, d.ripple / 100)}; }\n`

// ---- Views ---------------------------------------------------------------------
const apps = $$('[data-app]', stage)
const viewPanels = $$('[data-view-panel]', stage)
const center = (node) => {
  const r = node.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}
let goOrigin = null
function go(view, from) {
  if (!VIEWS[view]) return
  goOrigin = from ? center(from) : null
  dispatch({ type: 'view', view })
  goOrigin = null
}
const scrolls = {}
function renderView(before) {
  const view = state.view
  if (view === lastView) return
  if (lastView) scrolls[lastView] = stage.scrollTop
  lastView = view
  stage.dataset.view = view
  for (const app of apps) app.hidden = !app.dataset.app.split(' ').includes(view)
  for (const p of viewPanels) p.hidden = p.dataset.viewPanel !== view
  for (const a of $$('[data-go]', stage)) {
    if (a.closest('.app-nav, .ms-seg')) {
      if (a.dataset.go === view || (view === 'run' && a.dataset.go === 'inbox')) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
  }
  for (const b of $$('.kp-view')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  if (view === 'run') renderRun()
  stage.scrollTop = scrolls[view] ?? 0
  if (before && !motion.matches) {
    const p = viewPanels.find((x) => x.dataset.viewPanel === view)
    p?.animate([{ opacity: 0.5, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' })
  }
  document.title = `${VIEWS[view].label} · ${VIEWS[view].product} — Manaburn kit`
}
stage.addEventListener('click', (event) => {
  if (picking) return
  const a = event.target.closest('a[href], button[data-go], [data-example]')
  if (!a || !stage.contains(a)) return
  if (a.dataset.go) {
    event.preventDefault()
    go(a.dataset.go, a)
  } else if (a.dataset.example) {
    event.preventDefault()
    example(a.dataset.example)
  } else if (a.matches('a[href]')) {
    event.preventDefault()
    if (a.closest('.cx-tabs')) {
      for (const t of $$('a', a.parentElement)) t.removeAttribute('aria-current')
      a.setAttribute('aria-current', 'page')
    }
  }
})

// ---- Theme: one drawn icon cycles System, Light, Dark -----------------------------
const themeButton = $('#theme')
const NAMES = { system: 'System', light: 'Light', dark: 'Dark' }
const NEXT = { system: 'light', light: 'dark', dark: 'system' }
let themeOrigin = null
function reflectTheme({ preference, resolved: next }, origin) {
  themeButton.setAttribute('aria-label', `Theme: ${NAMES[preference]}${preference === 'system' ? `, now ${NAMES[next]}` : ''}. Switch to ${NAMES[NEXT[preference]]}.`)
  themeButton.title = `Theme: ${NAMES[preference]}`
  $('use', themeButton).setAttribute('href', `#i-${preference}`)
  const changedTheme = next !== resolved
  resolved = next
  syncHash()
  linkOut.value = new URL(shareHash(), location.href).href
  if (changedTheme) field?.setTheme(next, origin)
  return changedTheme
}
const onTheme = (t) => { if (reflectTheme(t, themeOrigin)) render(state) }
theme.subscribe(onTheme)
function swapTheme(mode) {
  theme.destroy()
  theme = createTheme(mode === null ? window : linkThemeEnv(mode, window))
  theme.subscribe(onTheme)
}
themeButton.addEventListener('click', () => {
  themeOrigin = center(themeButton)
  theme.set(NEXT[theme.preference])
  themeOrigin = null
})
window.addEventListener('hashchange', () => {
  if (!isKitHash(location.hash)) return
  const before = state
  state = open(location.hash, storage)
  swapTheme(state.theme)
  if (state.theme === null) save(storage, state)
  reflectTheme(theme)
  render(before)
})

// ---- Compare ------------------------------------------------------------------------
$('#compare').addEventListener('click', () => {
  dispatch({ type: 'compare' })
  say(state.comparing ? 'Showing the starting point. Your edits and the page are kept.' : 'Back to your edits.')
})

// ---- Studio / Advisory segment on the tuned spring -------------------------------------
const seg = $('.ms-seg')
const segButtons = $$('button', seg)
const ink = $('.mb-segment-ink', seg)
const segLeft = spring(420, 36)
const segRight = spring(420, 36)
const segPin = pin(ink)
const tune = (s, k, zeta) => { s.k = k; s.c = 2 * Math.sqrt(k) * zeta }
const segClip = () => `inset(0 ${Math.max(0, segRight.x)}px 0 ${Math.max(0, segLeft.x)}px round ${getComputedStyle(ink).borderTopLeftRadius})`
function segTarget() {
  const index = state.view === 'advisory' ? 1 : 0
  const b = segButtons[index]
  const l = b.offsetLeft - ink.offsetLeft
  return [l, ink.offsetWidth - l - b.offsetWidth]
}
function paintSegment(dt) {
  const a = stepSpring(segLeft, dt)
  const b = stepSpring(segRight, dt)
  if (a && b) { segPin.clear(); return true }
  segPin.set({ clipPath: segClip() })
  return false
}
function placeSegment(snap) {
  if (seg.offsetParent === null) return
  const [l, r] = segTarget()
  if (snap || motion.matches || !['studio', 'advisory'].includes(state.view)) {
    snapSpring(segLeft, l)
    snapSpring(segRight, r)
    segPin.clear()
    return
  }
  const { leadingK, trailingK, dampingRatio } = springFor(shown(state))
  const movingRight = l > segLeft.t
  tune(segLeft, movingRight ? trailingK : leadingK, dampingRatio)
  tune(segRight, movingRight ? leadingK : trailingK, dampingRatio)
  segLeft.t = l
  segRight.t = r
  segPin.set({ clipPath: segClip() })
  runSprings(paintSegment)
}
// The header gains its surface once the page scrolls, as on the live site.
const ms = $('.ms')
stage.addEventListener('scroll', () => {
  ms.toggleAttribute('data-scrolled', stage.scrollTop > 4)
  field?.measureCalm(true)
}, { passive: true })

// ---- Advisory ladder ------------------------------------------------------------------
for (const rung of $$('.ms-rung')) {
  rung.addEventListener('click', () => {
    for (const r of $$('.ms-rung')) r.setAttribute('aria-pressed', String(r === rung))
    $('#request-label').textContent = `Request a ${rung.dataset.rung}`
  })
}

// ---- Spellbook search ---------------------------------------------------------------------
const query = $('#q')
const results = $('#results')
const count = $('#count')
const empty = $('#empty')
function marked(text, q) {
  const span = el('span')
  for (const run of highlight(text, q)) span.append(run.hit ? el('mark', null, run.text) : run.text)
  return span
}
function runSearch(q, browse = false) {
  const found = q.trim() || browse ? search(q) : []
  results.replaceChildren(...found.map((skill, i) => {
    const li = el('li', 'kit-result')
    const button = el('button', 'kit-result-head')
    button.type = 'button'
    button.id = `skill-${i}`
    button.setAttribute('aria-expanded', 'false')
    button.setAttribute('aria-controls', `skill-${i}-detail`)
    button.append(
      Object.assign(marked(skill.name, q), { className: 'kit-skill' }),
      Object.assign(marked(skill.summary, q), { className: 'kit-summary' }),
      el('span', 'mb-meta kit-shelf', skill.shelf),
      icon('chevron'),
    )
    const detailBox = el('div', 'kit-detail')
    detailBox.id = `skill-${i}-detail`
    detailBox.hidden = true
    const use = el('button', 'mb-pill', `Copy /${skill.name}`)
    use.type = 'button'
    use.addEventListener('click', async () => {
      const ok = await copy(`/${skill.name}`)
      count.textContent = ok ? `Copied /${skill.name}` : `Copy blocked. Type /${skill.name}`
    })
    detailBox.append(el('p', null, skill.detail), use)
    button.addEventListener('click', () => {
      const openIt = button.getAttribute('aria-expanded') !== 'true'
      button.setAttribute('aria-expanded', String(openIt))
      detailBox.hidden = !openIt
      if (openIt && !motion.matches) detailBox.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' })
      field?.measureCalm(false)
    })
    li.append(button, detailBox)
    return li
  }))
  const trimmed = q.trim()
  empty.hidden = found.length > 0 || !trimmed
  results.hidden = found.length === 0
  $('#empty-query').textContent = trimmed
  count.textContent = !trimmed ? `${SKILLS.length} skills in this selection`
    : found.length ? `${found.length} ${found.length === 1 ? 'skill matches' : 'skills match'} “${trimmed}”`
      : 'No matches'
  field?.measureCalm(false)
}
const reveal = () => (empty.hidden ? count : empty).scrollIntoView({ block: 'nearest', behavior: motion.matches ? 'instant' : 'smooth' })
$('#search').addEventListener('submit', (event) => {
  event.preventDefault()
  runSearch(query.value, true)
  reveal()
})
query.addEventListener('search', () => { if (!query.value) runSearch('') })
for (const chip of $$('[data-try]')) {
  chip.addEventListener('click', () => {
    query.value = chip.dataset.try
    runSearch(query.value)
    reveal()
  })
}
$('#clear').addEventListener('click', () => {
  query.value = ''
  runSearch('')
  query.focus()
})
runSearch('')

// ---- Overmind inbox and run detail ------------------------------------------------------------
const rowsBox = $('#rows')
const inboxEmpty = $('#inbox-empty')
const inboxFilter = $('.inbox-filter')
const filterRadios = $$('input[name=inbox]', inboxFilter)
const live = $('#inbox-live')
let box = inbox()
let runId = box.runs[0].id
function act(run) {
  box = reduceInbox(box, { type: 'act', id: run.id })
  const now = box.runs.find((r) => r.id === run.id).status
  return now === 'archived' ? 'archived' : STATUS[now].label
}
function renderInbox(focusIndex) {
  for (const radio of filterRadios) radio.checked = radio.value === box.filter
  const shownRuns = visible(box)
  const n = counts(box)
  $('#mine-count').textContent = n.mine
  $('#all-count').textContent = n.all
  rowsBox.replaceChildren(...shownRuns.map((run, index) => {
    const s = STATUS[run.status]
    const li = el('li', 'inbox-row')
    li.dataset.status = run.status
    const time = el('time', 'mb-meta inbox-time', run.time)
    time.dateTime = run.time
    const status = el('span', 'inbox-status')
    status.append(icon(`st-${run.status}`), el('span', null, s.label))
    const text = el('span', 'inbox-text')
    const title = el('button', 'inbox-title', run.title)
    title.type = 'button'
    title.addEventListener('click', () => {
      runId = run.id
      go('run', title)
    })
    text.append(title, el('span', 'mb-meta', run.repo))
    const action = el('button', `mb-pill ${run.status === 'review' ? '' : 'mb-pill-secondary'} inbox-action`, s.action)
    action.type = 'button'
    action.disabled = !s.next
    action.setAttribute('aria-label', `${s.action}: ${run.title}`)
    action.addEventListener('click', () => {
      live.textContent = `${run.title}: ${act(run)}`
      renderInbox(index)
    })
    li.append(time, status, text, action)
    return li
  }))
  inboxEmpty.hidden = shownRuns.length > 0
  rowsBox.hidden = shownRuns.length === 0
  if (focusIndex != null) {
    const buttons = $$('.inbox-action:not(:disabled)', rowsBox)
    ;(buttons[Math.min(focusIndex, buttons.length - 1)] ?? (inboxEmpty.hidden ? $('input[name=inbox]:checked', inboxFilter) : $('#show-all'))).focus()
  }
  field?.measureCalm(false)
}
inboxFilter.addEventListener('change', (event) => {
  box = reduceInbox(box, { type: 'filter', filter: event.target.value })
  renderInbox()
})
$('#show-all').addEventListener('click', () => {
  box = reduceInbox(box, { type: 'filter', filter: 'all' })
  renderInbox(0)
})
renderInbox()

const runAct = $('#run-act')
const runFeedback = $('#run-feedback')
function renderRun() {
  const run = box.runs.find((r) => r.id === runId) ?? box.runs[0]
  const info = detail(run)
  $('#run-repo').textContent = `${run.repo} · ${run.time}`
  $('#run-h').textContent = run.title
  const badge = $('#run-status')
  badge.dataset.status = run.status
  badge.replaceChildren(icon(`st-${run.status === 'archived' ? 'passed' : run.status}`), run.status === 'archived' ? 'Archived' : STATUS[run.status].label)
  $('#run-facts').replaceChildren(...[['Branch', info.branch], ['Model', info.model], ['Duration', info.duration], ['Cost', info.cost]].map(([k, v]) => {
    const d = el('div')
    d.append(el('dt', null, k), el('dd', null, v))
    return d
  }))
  $('#run-evidence').replaceChildren(...info.evidence.map((e) => {
    const li = el('li')
    li.dataset.ok = String(e.ok)
    li.append(icon(e.ok ? 'check' : 'x'), el('b', null, e.label), el('pre', null, e.output))
    return li
  }))
  const s = STATUS[run.status]
  runAct.textContent = s ? s.action : 'Archived'
  runAct.disabled = !s?.next
  runAct.title = run.status === 'running' ? 'Wait for the run to finish' : ''
}
runAct.addEventListener('click', () => {
  const run = box.runs.find((r) => r.id === runId)
  runAct.setAttribute('aria-busy', 'true')
  runAct.disabled = true
  const label = runAct.textContent
  runAct.replaceChildren(el('span', 'k-spinner'), label)
  setTimeout(() => {
    runAct.removeAttribute('aria-busy')
    const now = act(run)
    runFeedback.className = 'om-feedback is-ok'
    runFeedback.textContent = `${label} done. ${run.title} is now ${now.toLowerCase()}.`
    renderRun()
    renderInbox()
  }, motion.matches ? 150 : 700)
})
$('#run-changes').addEventListener('click', () => {
  runFeedback.className = 'om-feedback'
  runFeedback.textContent = 'Changes requested. In the real inbox this reopens the run; here nothing is sent.'
})

// ---- Overmind ledger -------------------------------------------------------------------------
let ledger = table()
const ledgerCols = $('#ledger-cols')
for (const col of COLUMNS) {
  const th = el('th')
  th.scope = 'col'
  th.dataset.key = col.key
  if (col.numeric) th.className = 'num'
  const b = el('button', null, col.label)
  b.type = 'button'
  b.append(icon('sort'))
  b.addEventListener('click', () => {
    ledger = reduceTable(ledger, { type: 'sort', key: col.key })
    renderLedger()
    $('#ledger-live').textContent = `Sorted by ${col.label}, ${ledger.dir === 'asc' ? 'ascending' : 'descending'}`
  })
  th.append(b)
  ledgerCols.append(th)
}
function renderLedger() {
  const list = ledgerRows(ledger)
  for (const th of $$('th', ledgerCols)) {
    if (th.dataset.key === ledger.sort) th.setAttribute('aria-sort', ledger.dir === 'asc' ? 'ascending' : 'descending')
    else th.removeAttribute('aria-sort')
  }
  $('#ledger-rows').replaceChildren(...list.map((r) => {
    const tr = el('tr')
    const cell = (text, cls) => el('td', cls, text)
    const st = el('td')
    st.append(el('span', `k-badge ${{ passed: 'is-ok', failed: 'is-bad', review: 'is-warn' }[r.status] ?? ''}`, { passed: 'Passed', failed: 'Failed', review: 'Needs review', running: 'Running' }[r.status]))
    tr.append(cell(r.id, 'mono'), cell(r.title, 'title'), cell(r.repo, 'mono'), cell(r.model, 'mono'), st, cell(String(r.minutes), 'num'), cell(`$${r.cost.toFixed(2)}`, 'num'), cell(r.started, 'num'))
    return tr
  }))
  const t = totals(list)
  const foot = $('#ledger-total')
  const label = el('td', null, `${t.runs} ${t.runs === 1 ? 'run' : 'runs'}`)
  label.colSpan = 5
  foot.replaceChildren(label, el('td', 'num', String(t.minutes)), el('td', 'num', `$${t.cost.toFixed(2)}`), el('td'))
  $('#ledger-empty').hidden = list.length > 0
  $('.om-table-wrap', $('[data-view-panel=ledger]')).hidden = list.length === 0
  $('#ledger-q').value = ledger.query
  $('#ledger-status').value = ledger.status
}
$('#ledger-q').addEventListener('input', (e) => { ledger = reduceTable(ledger, { type: 'query', value: e.target.value }); renderLedger() })
$('#ledger-status').addEventListener('change', (e) => { ledger = reduceTable(ledger, { type: 'status', value: e.target.value }); renderLedger() })
$('#ledger-clear').addEventListener('click', () => { ledger = reduceTable(ledger, { type: 'clear' }); renderLedger(); $('#ledger-q').focus() })
renderLedger()

// ---- Overmind settings -------------------------------------------------------------------------
const form = $('#settings')
const modelSelect = $('#s-model')
for (const [id, label] of Object.entries(MODELS)) modelSelect.append(Object.assign(el('option', null, label), { value: id }))
let tried = false
function readForm() {
  const f = form.elements
  return {
    name: f.name.value, email: f.email.value, model: f.model.value, parallel: Number(f.parallel.value), policy: f.policy.value,
    notifyFailed: f.notifyFailed.checked, notifyReview: f.notifyReview.checked, notifyPassed: f.notifyPassed.checked, archive: f.archive.checked,
  }
}
function fillForm(v) {
  const f = form.elements
  f.name.value = v.name
  f.email.value = v.email
  f.model.value = v.model
  f.parallel.value = v.parallel
  f.policy.value = v.policy
  for (const k of ['notifyFailed', 'notifyReview', 'notifyPassed', 'archive']) f[k].checked = v[k]
  $('#s-parallel-out').textContent = String(v.parallel)
}
function showErrors(errors) {
  for (const name of ['name', 'email', 'model', 'parallel', 'policy']) {
    const msg = $(`#s-${name}-msg`)
    msg.textContent = errors[name] ?? ''
    const input = name === 'policy' ? null : form.elements[name]
    if (input) input.setAttribute('aria-invalid', String(Boolean(errors[name])))
  }
}
fillForm(SETTINGS_DEFAULTS)
form.addEventListener('input', () => {
  $('#s-parallel-out').textContent = form.elements.parallel.value
  if (tried) showErrors(validate(readForm()))
  $('#s-feedback').textContent = ''
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  tried = true
  const errors = validate(readForm())
  showErrors(errors)
  const feedback = $('#s-feedback')
  const first = Object.keys(errors)[0]
  if (first) {
    feedback.className = 'om-feedback is-bad'
    feedback.textContent = `${Object.keys(errors).length === 1 ? 'One field needs' : `${Object.keys(errors).length} fields need`} attention.`
    ;(first === 'policy' ? form.elements.policy[0] : form.elements[first]).focus()
    return
  }
  const save = $('#s-save')
  save.setAttribute('aria-busy', 'true')
  save.disabled = true
  save.replaceChildren(el('span', 'k-spinner'), 'Saving')
  setTimeout(() => {
    save.removeAttribute('aria-busy')
    save.disabled = false
    save.textContent = 'Save settings'
    feedback.className = 'om-feedback is-ok'
    feedback.textContent = 'Saved in this page. Nothing left the browser.'
  }, motion.matches ? 150 : 700)
})
$('#s-revert').addEventListener('click', () => {
  tried = false
  fillForm(SETTINGS_DEFAULTS)
  showErrors({})
  $('#s-feedback').className = 'om-feedback'
  $('#s-feedback').textContent = 'Reverted to the workspace defaults.'
})

// ---- Components ------------------------------------------------------------------------------------
{
  const tabs = $$('.cx-seg [role=tab]')
  const select = (i, focus) => {
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1 })
    $('#cx-p1').textContent = `Showing: ${tabs[i].textContent}`
    $('#cx-p1').setAttribute('aria-labelledby', tabs[i].id)
    if (focus) tabs[i].focus()
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i))
    t.addEventListener('keydown', (e) => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
      if (n == null) return
      e.preventDefault()
      select((n + tabs.length) % tabs.length, true)
    })
  })
  const busy = $('#cx-busy')
  busy.addEventListener('click', () => {
    if (busy.getAttribute('aria-busy') === 'true') return
    busy.setAttribute('aria-busy', 'true')
    busy.replaceChildren(el('span', 'k-spinner'), el('span', null, 'Running'))
    $('#cx-busy-msg').textContent = 'Running checks…'
    setTimeout(() => {
      busy.replaceChildren(icon('check'), el('span', null, 'Passed'))
      $('#cx-busy-msg').textContent = 'All 41 checks passed.'
      setTimeout(() => {
        busy.removeAttribute('aria-busy')
        busy.replaceChildren(el('span', null, 'Run checks'))
      }, 1600)
    }, motion.matches ? 200 : 1100)
  })
  const toggle = $('#cx-toggle')
  toggle.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true'
    toggle.setAttribute('aria-pressed', String(on))
    toggle.textContent = on ? 'Pinned' : 'Pin'
  })
  const range = $('#cx-range')
  range.addEventListener('input', () => { $('#cx-range-out').textContent = `$${range.value}` })
}

// ---- Trace: where a control lands, and pick an element to find its controls ----------------------------
const TRACE = [
  ['button', '.mb-pill, .ms-mark, .ms-cta, .app-nav a, .ms-go i'],
  ['size', '.mb-pill, .ms-mark, .ms-cta, .ms-seg, .k-field input, .k-field select, .kit-searchbox input'],
  ['press', '.mb-pill, .ms-mark, .ms-ship a, .ms-door, .ms-rung'],
  ['timing', '.mb-pill, .app-nav a, .kit-result-head, .k-switch-track'],
  ['stiffness', '.ms-seg'], ['damping', '.ms-seg'],
  ['meta', '.mb-meta, time, code, pre, .ms-ship span, .ms-foot, .ms-rung .n, .ms-rung .pr, .ms-rung .mt, .ms-door small, .ms-note, td.mono, td.num, .kit-skill, .k-badge, .om-badge, .om-facts dd, .om-facts dt'],
  ['display', 'h1, h2, .mb-title, .cx-h, .ms-door strong, .ms-rung .nm, .kit-empty p, blockquote, .cx-card-t'],
  ['row', '.ms-ship a, .inbox-row, .om-table td, .kit-result-head, .cx-list li'],
  ['pad', '.ms-door, .ms-rung, .om-form, .cx-card'],
  ['radius', '.ms-ship, .ms-door, .ms-rung, .om-table-wrap, .om-form, .om-facts, .mb-card, .sb-guide blockquote'],
  ['elevation', '.ms-ship, .ms-door, .ms-rung, .om-table-wrap, .om-form, .mb-card, .kit-searchbox'],
  ['stroke', '.ms-ship, .ms-rung, .inbox-row, .kit-result, .om-table-wrap, .om-form, .app-top, .ms-foot, .cx-sec, .mb-card'],
  ['line', '.ms-ship, .ms-rung, .inbox-row, .kit-result, .om-table td, .om-form, .app-top, .ms-foot, .cx-sec, .mb-card, .cx-list li'],
  ['measure', '.sb-guide p, .sb-standfirst, .om-sub-lede, .kit-detail p'],
  ['gap', '.ms-grid, .cx-grid, .kit-search, .om-form, .kit-try, .cx-row'],
  ['margin', '.ms-main, .app-page, .ms-hdr, .app-top, .ms-foot'],
  ['accent', 'em, mark, .k-badge.is-warn, .k-badge.is-bad, .k-progress span, .inbox-row[data-status=review] .inbox-status, .inbox-row[data-status=failed] .inbox-status, .kit-empty q'],
  ['surface', '.ms-ship, .ms-rung, .om-form, .om-table-wrap, .kit-searchbox, .om-facts div, .mb-card, .ms-foot, .ms-mark'],
  ['body', 'p, li, label, .ms-ship b, .ms-lede, td.title, .inbox-title'],
  ['text', 'h1, h2, p, li, td, label, .ms-ship b'],
  ['canvas', '.ms-main, .app-page'],
]
const traceKey = (key) => {
  if (!key) return null
  const role = Object.keys(ROLES).find((r) => key.startsWith(r) && key !== r)
  if (role) return role
  return key.replace(/(Alpha)?[LD]$/, '').replace(/^lineAlpha$/, 'line')
}
let traced = []
function trace(key) {
  for (const n of traced) n.classList.remove('is-traced')
  traced = []
  const t = traceKey(key)
  const entry = TRACE.find(([k]) => k === t)
  if (!entry) { delete stage.dataset.trace; return }
  const view = viewPanels.find((p) => !p.hidden)?.closest('[data-app]')
  traced = $$(entry[1], view ?? stage).filter((n) => n.offsetParent !== null && !n.closest('[hidden]'))
  for (const n of traced) n.classList.add('is-traced')
  stage.dataset.trace = t
}
panel.addEventListener('pointerover', (e) => trace(e.target.closest('.kc')?.dataset.key))
panel.addEventListener('pointerleave', () => trace(null))
panel.addEventListener('focusin', (e) => trace(e.target.closest('.kc')?.dataset.key))
panel.addEventListener('focusout', () => trace(null))

let picking = false
function startPick() {
  picking = true
  stage.dataset.picking = ''
  say('Click an element on the page to jump to its controls. Escape cancels.')
}
function stopPick() {
  picking = false
  delete stage.dataset.picking
}
const TAB_OF = { color: 'color', type: 'type', space: 'space', buttons: 'buttons', field: 'field' }
stage.addEventListener('click', (event) => {
  if (!picking) return
  event.preventDefault()
  event.stopPropagation()
  stopPick()
  const target = event.target
  const order = ['button', 'meta', 'display', 'row', 'body', 'radius']
  const hit = order.map((k) => TRACE.find(([t]) => t === k)).find(([, sel]) => target.closest(sel))
  const key = hit ? ({ button: 'button', meta: 'metaSize', display: 'displaySize', row: 'row', body: 'bodySize', radius: 'radius' })[hit[0]] : 'canvasL'
  const realKey = key === 'canvasL' && resolved === 'dark' ? 'canvasD' : key
  if (!panelOpen) setPanel(true)
  showTab(TAB_OF[SCHEMA[realKey].group])
  const c = controls[realKey]
  c.box.scrollIntoView({ block: 'center', behavior: motion.matches ? 'instant' : 'smooth' })
  ;(c.input ?? c.radios?.find((r) => r.checked) ?? c.radios?.[0])?.focus({ preventScroll: true })
  if (!motion.matches) c.box.animate([{ backgroundColor: 'color-mix(in srgb, var(--mb-accent) 18%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 900, easing: 'ease-out' })
  say(`${SCHEMA[realKey].label}: the controls for what you picked.`)
}, true)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && picking) { stopPick(); say('Pick cancelled.') }
})

// ---- Field --------------------------------------------------------------------------------------------
function applyField(design) {
  if (!field) return
  const f = fieldFor(design, state.view)
  fieldBox.dataset.mbTexture = design.texture
  field.setColors(f.colors)
  field.tune(f)
  field.setForm(f.form, goOrigin)
  field.pause(design.texture !== 'halftone')
  if (design.texture === 'off' || design.texture === 'still' || (design.lens === 0 && design.ripple === 0)) { field.leave(); lensOff() }
}
const calmBox = () => {
  const p = viewPanels.find((x) => !x.hidden)
  return p ? (p.matches('[data-calm]') ? p : p.querySelector('[data-calm]')) : null
}
const lens = $('.kit-lens')
const lx = spring(90, 17)
const ly = spring(90, 17)
const lensPin = pin(lens)
let lensShown = false
function lensOff() {
  lensShown = false
  lens.classList.remove('on')
}
function paintLens(dt) {
  const a = stepSpring(lx, dt)
  const b = stepSpring(ly, dt)
  lensPin.set({ transform: `translate(${lx.x}px, ${ly.x}px)` })
  return a && b
}
function cssPointer(x, y) {
  const { leadingK, dampingRatio } = springFor(shown(state))
  tune(lx, leadingK / 4, dampingRatio)
  tune(ly, leadingK / 4, dampingRatio)
  if (!lensShown) { snapSpring(lx, x); snapSpring(ly, y) }
  lx.t = x
  ly.t = y
  lensPin.set({ transform: `translate(${lx.x}px, ${ly.x}px)` })
  lensShown = true
  lens.classList.add('on')
  runSprings(paintLens)
}
function cssRipple(x, y) {
  const ring = el('span', 'kit-ripple')
  fieldBox.append(ring)
  ring.animate(
    [{ transform: `translate(${x}px, ${y}px) scale(.1)`, opacity: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 0 }],
    { duration: 700, easing: 'cubic-bezier(.23,1,.32,1)' },
  ).finished.then(() => ring.remove(), () => ring.remove())
}
const openGround = (target) => !target.closest('a, button, input, label, select, summary, textarea, table, .kit-panel, .kit-float, .app-top, .ms-hdr, .ms-ship, .ms-door, .ms-rung, .om-form')
const live2D = (d) => d.texture === 'dots' || d.texture === 'hatch'
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' && !e.buttons) return
  if (panel.contains(e.target) || float.contains(e.target)) return
  const d = shown(state)
  if (d.lens === 0 || d.texture === 'off' || d.texture === 'still') return
  if (d.texture === 'halftone') field.pointer(e.clientX, e.clientY)
  else if (live2D(d) && !motion.matches) cssPointer(e.clientX, e.clientY)
}, { passive: true })
window.addEventListener('pointerdown', (e) => {
  if (picking || panel.contains(e.target) || float.contains(e.target)) return
  const d = shown(state)
  if (d.texture === 'off' || d.texture === 'still') return
  const ripple = d.ripple > 0 && openGround(e.target)
  if (d.texture === 'halftone') {
    if (d.lens > 0) field.pointer(e.clientX, e.clientY)
    if (ripple) field.poke(e.clientX, e.clientY)
  } else if (!motion.matches) {
    if (d.lens > 0) cssPointer(e.clientX, e.clientY)
    if (ripple) cssRipple(e.clientX, e.clientY)
  }
}, { passive: true })
const leave = () => { field.leave(); lensOff() }
window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave() }, { passive: true })
window.addEventListener('pointercancel', leave)
window.addEventListener('blur', leave)
document.documentElement.addEventListener('pointerleave', leave)
panel.addEventListener('pointerenter', leave)
new ResizeObserver(() => { placeSegment(true); field?.measureCalm(true) }).observe(stage)
motion.addEventListener('change', () => { lensOff(); render(state) })

field = mountField(fieldBox, $('canvas', fieldBox), theme.resolved, calmBox)
reflectTheme(theme)
showTab('page')
render(null)

const faces = [
  '400 16px "IBM Plex Sans"', '500 16px "IBM Plex Sans"', '600 16px "IBM Plex Sans"',
  '400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"',
  '400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"',
]
Promise.allSettled(faces.map((face) => document.fonts.load(face))).then(() => {
  placeSegment(true)
  field.measureCalm(true)
})
