import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mountField } from '../src/field.mjs'

test('reduced motion draws a static field, snaps appearance and cleans up its frame loop', (t) => {
  const document = new EventTarget()
  document.hidden = false
  const motion = new EventTarget()
  motion.matches = true
  const window = {
    devicePixelRatio: 1,
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)')
      return motion
    },
  }
  let observer
  class ResizeObserver {
    constructor(fn) { this.resize = fn; observer = this }
    observe() { this.connected = true }
    disconnect() { this.connected = false }
  }
  let id = 0
  let now = 0
  const pending = new Map()
  const requestAnimationFrame = (fn) => { pending.set(++id, fn); return id }
  const cancelAnimationFrame = (key) => pending.delete(key)
  for (const [key, value] of Object.entries({ document, window, ResizeObserver, requestAnimationFrame, cancelAnimationFrame })) {
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => delete globalThis[key])
  }
  t.mock.method(globalThis.performance, 'now', () => now)
  const step = () => {
    now += 1000 / 60
    const frames = [...pending.values()]
    pending.clear()
    frames.forEach(fn => fn(now))
  }

  let draws = 0
  const uniforms = new Map()
  const gl = new Proxy({
    drawArrays() { draws++ },
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_, name) => name,
    uniform1f: (name, value) => uniforms.set(name, value),
  }, { get: (target, key) => target[key] ?? (() => {}) })
  const classes = new Set()
  const canvas = new EventTarget()
  canvas.getContext = (type) => { assert.equal(type, 'webgl2'); return gl }
  canvas.classList = {
    add: value => classes.add(value),
    contains: value => classes.has(value),
    remove: value => classes.delete(value),
  }
  const box = { clientWidth: 390, clientHeight: 844 }
  const field = mountField(box, canvas, 'light')
  assert.ok(observer.connected)
  step()
  assert.ok(classes.has('ready'))
  assert.equal(draws, 1)
  assert.equal(pending.size, 0)
  assert.equal(uniforms.get('uT'), 23)
  assert.equal(uniforms.get('uBase'), 0)
  field.pointer(20, 20)
  field.poke(20, 20)
  step()
  assert.equal(draws, 1)
  field.setTheme('dark', [200, 30])
  step()
  assert.equal(draws, 2)
  assert.equal(uniforms.get('uBase'), 1)
  assert.equal(pending.size, 0)

  motion.matches = false
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  step()
  assert.equal(pending.size, 1)
  field.setTheme('light', [200, 30])
  motion.matches = true
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  step()
  assert.equal(uniforms.get('uBase'), 0)
  assert.equal(pending.size, 0)
  field.destroy()
  motion.dispatchEvent(Object.assign(new Event('change'), { matches: motion.matches }))
  assert.equal(pending.size, 0)
  assert.equal(observer.connected, false)
  assert.equal(classes.has('ready'), false)
})
