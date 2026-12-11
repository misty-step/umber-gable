import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runSprings, snapSpring, spring, stepSpring } from '../src/springs.mjs'

test('springs integrate damping and displacement with the source fixed-step update', () => {
  const s = spring(90, 17)
  assert.deepEqual(s, { k: 90, c: 17, x: 0, v: 0, t: 0 })
  s.t = 10
  assert.equal(stepSpring(s, 1 / 240), false)
  assert.ok(Math.abs(s.v - 3.75) < 1e-12)
  assert.ok(Math.abs(s.x - .015625) < 1e-12)
  const a = spring(90, 17, -10)
  const b = { ...a }
  a.t = b.t = 6
  stepSpring(a, 1 / 60)
  for (let i = 0; i < 4; i++) stepSpring(b, 1 / 240)
  assert.deepEqual(a, b)
})

test('retargeting moves both ways and eventually settles; snapping clears velocity', () => {
  const s = spring(420, 36)
  s.t = 100
  assert.equal(stepSpring(s, 1 / 60), false)
  assert.ok(s.x > 0 && s.v > 0)
  s.t = -50
  let settled = false
  for (let i = 0; i < 240 && !settled; i++) settled = stepSpring(s, 1 / 60)
  assert.ok(settled)
  assert.ok(Math.abs(s.x + 50) < .02)
  assert.ok(Math.abs(s.v) < .02)
  snapSpring(s, 17)
  assert.deepEqual([s.x, s.v, s.t], [17, 0, 17])
  assert.equal(stepSpring(s, 1 / 60), true)
})

test('spring tasks share one animation frame, de-duplicate, cap dt and stop when settled', (t) => {
  const pending = []
  t.mock.method(globalThis.performance, 'now', () => 100)
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true, value: (fn) => pending.push(fn),
  })
  t.after(() => delete globalThis.requestAnimationFrame)
  const calls = []
  const a = dt => { calls.push(['a', dt]); return true }
  const b = dt => { calls.push(['b', dt]); return calls.length === 3 }
  runSprings(a)
  runSprings(a)
  runSprings(b)
  assert.equal(pending.length, 1)
  pending.shift()(116)
  assert.equal(pending.length, 1)
  pending.shift()(300)
  assert.deepEqual(calls, [['a', .016], ['b', .016], ['b', .05]])
  assert.equal(pending.length, 0)
})
