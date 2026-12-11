import { mountField } from '../src/field.mjs'
import { runSprings, snapSpring, spring, stepSpring } from '../src/springs.mjs'
import { createTheme } from '../src/theme.mjs'
import tokens from '../src/tokens.json' with { type: 'json' }

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
const theme = createTheme()
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const fieldBox = $('.ug-field')
const field = mountField(fieldBox, $('canvas'), theme.resolved, () => $('.view:not([hidden]) [data-calm]'))

const themeButton = $('#theme-button')
const themes = $('#themes')
const radios = $$('#themes input')
const swatches = $$('[data-color]')
const labels = { system: 'System', light: 'Light', dark: 'Dark' }
let resolved = theme.resolved
function reflectTheme({ preference, resolved: next }) {
  for (const radio of radios) {
    radio.checked = radio.value === preference
    radio.autofocus = radio.checked
  }
  for (const row of swatches) {
    const hex = tokens.colors[next][row.dataset.color]
    row.hidden = !hex
    row.querySelector('dd').textContent = hex ?? ''
  }
  themeButton.setAttribute('aria-label', `Appearance: ${labels[preference]}`)
  themeButton.querySelector('use').setAttribute('href', `#${preference}`)
  if (next !== resolved) field.setTheme(next)
  resolved = next
}
reflectTheme(theme)
theme.subscribe(reflectTheme)
function chooseTheme(radio) {
  theme.set(radio.value)
  themes.hidePopover()
  themeButton.focus({ preventScroll: true })
}
themes.addEventListener('change', (event) => {
  if (event.target.name === 'theme') chooseTheme(event.target)
})
// Reselecting the current radio fires click, but not change.
themes.addEventListener('click', (event) => {
  if (event.target.name === 'theme' && event.target.value === theme.preference) chooseTheme(event.target)
})

const tabs = $$('[role=tab]')
const views = $$('[role=tabpanel]')
const overlay = $('.ug-segment-ink')
const left = spring(420, 36)
const right = spring(420, 36)
let segment
let selected = 0
let entering

// The two source spring edges stretch toward the next door. WAAPI paints
// the clip without touching the element's style attribute.
const clip = () => `inset(0 ${Math.max(0, right.x)}px 0 ${Math.max(0, left.x)}px round 9999px)`
function paintSegment(dt) {
  const a = stepSpring(left, dt)
  const b = stepSpring(right, dt)
  if (a && b) {
    segment?.cancel()
    segment = undefined
    return true
  }
  segment?.effect.setKeyframes([{ clipPath: clip() }])
  return false
}
function placeSegment(snap) {
  const width = tabs[0].offsetWidth
  const to = selected * width
  if (snap || motion.matches) {
    snapSpring(left, to)
    snapSpring(right, width - to)
    segment?.cancel()
    segment = undefined
    return
  }
  const movingRight = to > left.t
  left.k = movingRight ? 260 : 520
  right.k = movingRight ? 520 : 260
  left.c = 2 * Math.sqrt(left.k) * .78
  right.c = 2 * Math.sqrt(right.k) * .78
  left.t = to
  right.t = width - to
  segment?.cancel()
  segment = overlay.animate([{ clipPath: clip() }], { duration: 1, fill: 'both' })
  segment.pause()
  runSprings(paintSegment)
}
function selectTab(index, focus = false) {
  if (index !== selected) {
    selected = index
    for (const [i, tab] of tabs.entries()) {
      tab.setAttribute('aria-selected', String(i === index))
      tab.tabIndex = i === index ? 0 : -1
      views[i].hidden = i !== index
    }
    placeSegment(false)
    entering?.cancel()
    if (!motion.matches) {
      entering = views[index].animate(
        [{ opacity: .5, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' },
      )
    }
    field.measureCalm(true)
  }
  if (focus) tabs[index].focus()
}
placeSegment(true)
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
$('#enter-advisory').addEventListener('click', () => selectTab(1, true))
window.addEventListener('resize', () => placeSegment(true))
motion.addEventListener('change', () => {
  entering?.cancel()
  placeSegment(true)
})

const dialog = $('#specimen-dialog')
const drawerTitle = $('#drawer-title')
const detail = $$('[data-detail]')
const detailTitles = { system: 'Inspect the specimen', palette: 'Palette', type: 'Typography', motion: 'Motion' }
const close = $('.ug-dialog-head button')
let opener
for (const button of $$('[data-inspect]')) {
  button.addEventListener('click', () => {
    opener = button
    const id = button.dataset.inspect
    drawerTitle.textContent = detailTitles[id]
    for (const section of detail) section.hidden = section.dataset.detail !== id
    dialog.showModal()
    field.leave()
    field.pause(true)
  })
}
close.addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close()
})
dialog.addEventListener('close', () => {
  field.pause(false)
  opener?.focus({ preventScroll: true })
})

function onScroll() {
  $('.ug-chrome').toggleAttribute('data-scrolled', window.scrollY > 8)
  field.measureCalm(true)
}
window.addEventListener('scroll', onScroll, { passive: true })
onScroll()
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || e.buttons) field.pointer(e.clientX, e.clientY)
}, { passive: true })
window.addEventListener('pointerdown', (e) => {
  field.pointer(e.clientX, e.clientY)
  if (!e.target.closest('a, button, dialog, label, input, [popover], .ug-card')) field.poke(e.clientX, e.clientY)
}, { passive: true })
window.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'mouse') field.leave()
}, { passive: true })
window.addEventListener('pointercancel', field.leave)
window.addEventListener('blur', field.leave)
document.documentElement.addEventListener('pointerleave', field.leave)

function reflectMotion() {
  for (const hint of $$('.field-hint')) {
    hint.textContent = motion.matches ? 'Static halftone · Reduced motion.' : 'Tap open ground to send a ripple.'
  }
}
reflectMotion()
motion.addEventListener('change', reflectMotion)

// Load the complete source font set (including faces used only in details).
// As the source font gate does, measure the clear area again in its final faces.
const faces = [
  '400 16px "IBM Plex Sans"', '500 16px "IBM Plex Sans"', '600 16px "IBM Plex Sans"',
  '400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"',
  '400 16px "Instrument Serif"', 'italic 400 16px "Instrument Serif"',
]
Promise.allSettled(faces.map((face) => document.fonts.load(face))).then(() => field.measureCalm(true))
