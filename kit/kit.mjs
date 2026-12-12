import { mountField } from './src/field.mjs'
import { runSprings, snapSpring, spring, stepSpring } from './src/springs.mjs'
import { createTheme } from './src/theme.mjs'
import { ACCENTS, SCHEMA, SPRINGS, css, encode, exportJSON, open, reduce, save, shown } from './design.mjs'
import { SKILLS, highlight, search } from './skills.mjs'
import { STATUS, counts, inbox, reduceInbox, visible } from './inbox.mjs'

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
// two identical keyframes holds exactly that frame. (A single keyframe is
// interpolated from the underlying value, so paused at time 0 it never shows.)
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

// ---- Design state -------------------------------------------------------
let state = open(location.hash, storage)
if (location.hash !== '#kit') history.replaceState(null, '', '#kit')
save(storage, state)

// One constructed sheet carries every live choice. CSSOM, not style attributes,
// so the strict CSP holds. The text is the same one Export offers.
const sheet = new CSSStyleSheet()
const swatchSheet = new CSSStyleSheet()
swatchSheet.replaceSync(Object.entries(ACCENTS)
  .map(([id, c]) => `.kit-swatch[data-accent='${id}'] { --swatch: light-dark(${c.light}, ${c.dark}); }`).join('\n'))
document.adoptedStyleSheets = [...document.adoptedStyleSheets, swatchSheet, sheet]

const form = $('#controls')
const all = $('#all-controls')
const swatches = $('#swatches')
for (const [id, accent] of Object.entries(ACCENTS)) {
  const label = el('label', 'kit-swatch')
  label.dataset.accent = id
  const input = el('input')
  Object.assign(input, { type: 'radio', name: 'accent', value: id })
  label.append(input, el('span', 'mb-sr', accent.label))
  label.title = accent.label
  swatches.append(label)
}
for (const name of ['type', 'intensity']) Object.assign(form.elements[name], {
  min: SCHEMA[name].min, max: SCHEMA[name].max, step: SCHEMA[name].step,
})

function dispatch(action) {
  state = reduce(state, action)
  save(storage, state)
  render()
}
form.addEventListener('input', (event) => {
  const { name, value } = event.target
  if (name in SCHEMA) dispatch({ type: 'edit', key: name, value: event.target.type === 'range' ? Number(value) : value })
})
form.addEventListener('submit', (event) => event.preventDefault())

const note = $('#note')
const link = $('#link')
let noteTimer
function say(text) {
  note.textContent = text
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => { note.textContent = '' }, 4000)
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
const blocked = 'Copy blocked by the browser. Select the text to copy it.'

const compareButton = $('#compare')
compareButton.addEventListener('click', () => {
  dispatch({ type: 'compare' })
  say(state.comparing ? 'Showing the starting point. Your edits are kept.' : 'Back to your edits.')
})
$('#reset').addEventListener('click', () => {
  dispatch({ type: 'reset' })
  say('Defaults restored.')
})
$('#share').addEventListener('click', async () => {
  const url = new URL(encode(state.edits), location.href).href
  link.value = url
  const ok = await copy(url)
  say(ok ? 'Link copied. It carries design choices only.' : blocked)
  link.hidden = ok
  if (!ok) link.select()
})
const exportBox = $('#export-css')
for (const [id, text, done] of [['#copy-css', () => css(state.edits), 'CSS copied.'], ['#copy-json', () => exportJSON(state.edits), 'JSON copied.']]) {
  $(id).addEventListener('click', async () => {
    const value = text()
    const ok = await copy(value)
    say(ok ? done : blocked)
    if (!ok) {
      exportBox.textContent = value
      getSelection().selectAllChildren(exportBox)
    }
  })
}

const fieldBox = $('.mb-field')
const theme = createTheme()
let field

function render() {
  const design = shown(state)
  sheet.replaceSync(css(design, '.kit-stage, .mb-field'))
  for (const key of Object.keys(SCHEMA)) {
    const control = form.elements[key]
    if (control instanceof RadioNodeList) control.value = design[key]
    else control.value = design[key]
  }
  $('#type-out').textContent = `${design.type}%`
  $('#intensity-out').textContent = `${design.intensity}%`
  all.disabled = state.comparing
  const off = design.texture === 'off'
  $('#pointer-group').disabled = off
  form.elements.intensity.disabled = off || state.comparing
  $('#intensity-group').toggleAttribute('data-disabled', off || state.comparing)
  compareButton.setAttribute('aria-pressed', String(state.comparing))
  compareButton.textContent = state.comparing ? 'Show edits' : 'Compare'
  $('#showing').hidden = !state.comparing
  $('#export-css').textContent = css(state.edits)
  fieldBox.dataset.mbTexture = design.texture
  // Vermilion keeps the source field; other accents recolor its dots in both themes.
  if (design.accent === 'vermilion') field?.setAccent()
  else field?.setAccent(ACCENTS[design.accent].light, ACCENTS[design.accent].dark)
  field?.pause(design.texture !== 'halftone')
  if (design.pointer === 'still' || off) { field?.leave(); lensOff() }
  placeSegment(true)
  requestAnimationFrame(() => field?.measureCalm(false))
}

// ---- Theme: one drawn icon cycles System, Light, Dark --------------------
const themeButton = $('#theme')
const NAMES = { system: 'System', light: 'Light', dark: 'Dark' }
const NEXT = { system: 'light', light: 'dark', dark: 'system' }
let resolved = theme.resolved
function reflectTheme({ preference, resolved: next }, origin) {
  themeButton.setAttribute('aria-label', `Theme: ${NAMES[preference]}${preference === 'system' ? `, now ${NAMES[next]}` : ''}. Switch to ${NAMES[NEXT[preference]]}.`)
  themeButton.title = `Theme: ${NAMES[preference]}`
  $('use', themeButton).setAttribute('href', `#i-${preference}`)
  if (next !== resolved) field?.setTheme(next, origin)
  resolved = next
}
let themeOrigin = null
themeButton.addEventListener('click', () => {
  const r = themeButton.getBoundingClientRect()
  themeOrigin = [r.left + r.width / 2, r.top + r.height / 2]
  theme.set(NEXT[theme.preference])
  themeOrigin = null
})
theme.subscribe((t) => reflectTheme(t, themeOrigin))

// ---- Example switcher on the shared segment spring ------------------------
const tabs = $$('[role=tab]')
const panels = tabs.map((tab) => $(`#${tab.getAttribute('aria-controls')}`))
const overlay = $('.mb-segment-ink')
const left = spring(420, 36)
const right = spring(420, 36)
const segment = pin(overlay)
let selected = 0
const clip = () => `inset(0 ${Math.max(0, right.x)}px 0 ${Math.max(0, left.x)}px round ${getComputedStyle(overlay).borderTopLeftRadius})`
function paintSegment(dt) {
  const a = stepSpring(left, dt)
  const b = stepSpring(right, dt)
  if (a && b) {
    segment.clear()
    return true
  }
  segment.set({ clipPath: clip() })
  return false
}
function tune(s, k, zeta) {
  s.k = k
  s.c = 2 * Math.sqrt(k) * zeta
}
function placeSegment(snap) {
  const width = tabs[0].offsetWidth
  const to = selected * width
  if (snap || motion.matches) {
    snapSpring(left, to)
    snapSpring(right, width - to)
    segment.clear()
    return
  }
  const { leadingK, trailingK, dampingRatio } = SPRINGS[shown(state).spring]
  const movingRight = to > left.t
  tune(left, movingRight ? trailingK : leadingK, dampingRatio)
  tune(right, movingRight ? leadingK : trailingK, dampingRatio)
  left.t = to
  right.t = width - to
  segment.set({ clipPath: clip() })
  runSprings(paintSegment)
}
function selectTab(index, focus = false) {
  if (index !== selected) {
    selected = index
    for (const [i, tab] of tabs.entries()) {
      tab.setAttribute('aria-selected', String(i === index))
      tab.tabIndex = i === index ? 0 : -1
      panels[i].hidden = i !== index
    }
    placeSegment(false)
    if (!motion.matches) {
      panels[index].animate(
        [{ opacity: 0.4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' },
      )
    }
    field?.measureCalm(true)
  }
  if (focus) tabs[index].focus()
}
const keyTabs = { ArrowLeft: -1, ArrowRight: 1, Home: 0, End: tabs.length - 1 }
for (const [i, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTab(i))
  tab.addEventListener('keydown', (event) => {
    if (!Object.hasOwn(keyTabs, event.key)) return
    event.preventDefault()
    const index = event.key.startsWith('Arrow') ? (i + keyTabs[event.key] + tabs.length) % tabs.length : keyTabs[event.key]
    selectTab(index, true)
  })
}

// ---- Spellbook search ----------------------------------------------------
const query = $('#q')
const results = $('#results')
const count = $('#count')
const empty = $('#empty')
function marked(text, q) {
  const span = el('span')
  for (const run of highlight(text, q)) span.append(run.hit ? el('mark', null, run.text) : run.text)
  return span
}
// The question carries the first screen; the list appears once someone
// searches. Submitting an empty question browses the whole selection.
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
    const detail = el('div', 'kit-detail')
    detail.id = `skill-${i}-detail`
    detail.hidden = true
    const use = el('button', 'mb-pill', `Copy /${skill.name}`)
    use.type = 'button'
    use.addEventListener('click', async () => {
      const ok = await copy(`/${skill.name}`)
      count.textContent = ok ? `Copied /${skill.name}` : `Copy blocked. Type /${skill.name}`
    })
    detail.append(el('p', null, skill.detail), use)
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true'
      button.setAttribute('aria-expanded', String(open))
      detail.hidden = !open
      if (open && !motion.matches) detail.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' })
      field?.measureCalm(false)
    })
    li.append(button, detail)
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
// After a submit, bring the outcome (results or the recovery action) into view.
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

// ---- Overmind inbox ------------------------------------------------------
const rows = $('#rows')
const inboxEmpty = $('#inbox-empty')
const inboxFilter = $('.inbox-filter')
const filterRadios = $$('input[name=inbox]', inboxFilter)
const live = $('#inbox-live')
let box = inbox()
function renderInbox(focusIndex) {
  // The radios mirror state and never carry it (fieldset.elements is not a RadioNodeList).
  for (const radio of filterRadios) radio.checked = radio.value === box.filter
  const shownRuns = visible(box)
  const n = counts(box)
  $('#mine-count').textContent = n.mine
  $('#all-count').textContent = n.all
  rows.replaceChildren(...shownRuns.map((run, index) => {
    const s = STATUS[run.status]
    const li = el('li', 'inbox-row')
    li.dataset.status = run.status
    const time = el('time', 'mb-meta inbox-time', run.time)
    time.dateTime = run.time
    const status = el('span', 'inbox-status')
    status.append(icon(`st-${run.status}`), el('span', null, s.label))
    const text = el('span', 'inbox-text')
    text.append(el('span', 'inbox-title', run.title), el('span', 'mb-meta', run.repo))
    const action = el('button', `mb-pill ${run.status === 'review' ? '' : 'mb-pill-secondary'} inbox-action`, s.action)
    action.type = 'button'
    action.disabled = !s.next
    action.setAttribute('aria-label', `${s.action}: ${run.title}`)
    action.addEventListener('click', () => {
      box = reduceInbox(box, { type: 'act', id: run.id })
      const now = box.runs.find((r) => r.id === run.id).status
      live.textContent = `${run.title}: ${now === 'archived' ? 'archived' : STATUS[now].label}`
      renderInbox(index)
    })
    li.append(time, status, text, action)
    return li
  }))
  inboxEmpty.hidden = shownRuns.length > 0
  rows.hidden = shownRuns.length === 0
  if (focusIndex != null) {
    const buttons = $$('.inbox-action:not(:disabled)', rows)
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

// ---- Field and pointer responses -----------------------------------------
const stage = $('#stage')
field = mountField(fieldBox, $('canvas', fieldBox), theme.resolved, () => panels[selected])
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
  const { leadingK, dampingRatio } = SPRINGS[shown(state).spring]
  tune(lx, leadingK / 4, dampingRatio)
  tune(ly, leadingK / 4, dampingRatio)
  if (!lensShown) {
    snapSpring(lx, x)
    snapSpring(ly, y)
  }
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
const openGround = (target) => !target.closest('a, button, input, label, summary, .kit-card, .kit-controls, .kit-bar')
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' && !e.buttons) return
  const design = shown(state)
  if (design.pointer === 'still' || design.texture === 'off') return
  if (design.texture === 'halftone') field.pointer(e.clientX, e.clientY)
  else if (!motion.matches) cssPointer(e.clientX, e.clientY)
}, { passive: true })
window.addEventListener('pointerdown', (e) => {
  const design = shown(state)
  if (design.pointer === 'still' || design.texture === 'off') return
  const ripple = design.pointer === 'ripple' && openGround(e.target)
  if (design.texture === 'halftone') {
    field.pointer(e.clientX, e.clientY)
    if (ripple) field.poke(e.clientX, e.clientY)
  } else if (!motion.matches) {
    cssPointer(e.clientX, e.clientY)
    if (ripple) cssRipple(e.clientX, e.clientY)
  }
}, { passive: true })
const leave = () => { field.leave(); lensOff() }
window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave() }, { passive: true })
window.addEventListener('pointercancel', leave)
window.addEventListener('blur', leave)
document.documentElement.addEventListener('pointerleave', leave)
stage.addEventListener('scroll', () => field.measureCalm(true), { passive: true })
window.addEventListener('resize', () => placeSegment(true))
motion.addEventListener('change', () => { lensOff(); placeSegment(true) })
reflectTheme(theme)
render()

const faces = [
  '400 16px "IBM Plex Sans"', '500 16px "IBM Plex Sans"', '600 16px "IBM Plex Sans"',
  '400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"',
  '400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"',
]
Promise.allSettled(faces.map((face) => document.fonts.load(face))).then(() => {
  placeSegment(true)
  field.measureCalm(true)
})
