import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import { SKILLS, highlight, search } from '../kit/skills.mjs'

test('search matches every word, ranks name hits first, and empties cleanly', () => {
  assert.equal(search('').length, SKILLS.length)
  assert.equal(search('   ').length, SKILLS.length)
  const design = search('design').map((s) => s.name)
  assert.deepEqual(design.slice(0, 3).sort(), ['design', 'design-exploration', 'design-extract'])
  assert.deepEqual(search('verify live').map((s) => s.name), ['verify'])
  assert.ok(search('MOTION').some((s) => s.name === 'design'))
  assert.deepEqual(search('teleport'), [])
  assert.deepEqual(search('design teleport'), [])
})

test('highlighting splits text into runs without markup strings', () => {
  const runs = highlight('Polish any UI, page or motion.', 'mot pag')
  assert.equal(runs.map((r) => r.text).join(''), 'Polish any UI, page or motion.')
  assert.deepEqual(runs.filter((r) => r.hit).map((r) => r.text), ['pag', 'mot'])
  assert.deepEqual(highlight('<b>x</b>', ''), [{ text: '<b>x</b>', hit: false }])
})

test('the selection uses unique real skill names', () => {
  const names = SKILLS.map((s) => s.name)
  assert.equal(new Set(names).size, names.length)
  assert.ok(names.length >= 10 && names.length <= 20)
  for (const s of SKILLS) for (const key of ['name', 'shelf', 'summary', 'detail']) assert.ok(s[key], `${s.name} ${key}`)
})
