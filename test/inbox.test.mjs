import assert from 'node:assert/strict'
import { test } from 'node:test'
import { counts, inbox, reduceInbox, visible } from '../kit/inbox.mjs'

const ids = (state) => visible(state).map((run) => run.id)

test('Needs me shows review and failed runs; All shows every run; switching back works', () => {
  let s = inbox()
  assert.equal(s.filter, 'mine')
  assert.deepEqual(ids(s), [1, 3, 4])
  s = reduceInbox(s, { type: 'filter', filter: 'all' })
  assert.deepEqual(ids(s), [1, 2, 3, 4, 5, 6])
  s = reduceInbox(s, { type: 'filter', filter: 'mine' })
  assert.deepEqual(ids(s), [1, 3, 4])
  assert.equal(reduceInbox(s, { type: 'filter', filter: 'bogus' }), s)
})

test('actions move runs through their states and the counts follow', () => {
  let s = inbox()
  assert.deepEqual(counts(s), { mine: 3, all: 6 })
  s = reduceInbox(s, { type: 'act', id: 1 })
  s = reduceInbox(s, { type: 'act', id: 3 })
  assert.equal(s.runs.find((r) => r.id === 3).status, 'running')
  assert.equal(reduceInbox(s, { type: 'act', id: 3 }), s, 'a running run has no action')
  s = reduceInbox(s, { type: 'act', id: 4 })
  assert.deepEqual(ids(s), [], 'nothing needs me')
  assert.deepEqual(counts(s), { mine: 0, all: 6 })
  s = reduceInbox(s, { type: 'filter', filter: 'all' })
  assert.equal(ids(s).length, 6, 'Show all runs reveals everything')
  s = reduceInbox(s, { type: 'act', id: 5 })
  assert.deepEqual(counts(s), { mine: 0, all: 5 })
  assert.ok(!ids(s).includes(5), 'archived runs leave the list')
  s = reduceInbox(s, { type: 'filter', filter: 'mine' })
  assert.deepEqual(ids(s), [])
  assert.equal(inbox().runs[0].status, 'review', 'each inbox starts fresh')
})
