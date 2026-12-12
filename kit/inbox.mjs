/** The Overmind inbox example's state: runs, the Needs me / All filter, and actions. Pure. */
export const STATUS = Object.freeze({
  review: { label: 'Needs review', action: 'Approve', next: 'passed' },
  failed: { label: 'Failed', action: 'Retry', next: 'running' },
  running: { label: 'Running', action: 'Approve', next: null },
  passed: { label: 'Passed', action: 'Archive', next: 'archived' },
})
export const FILTERS = Object.freeze(['mine', 'all'])

export function inbox() {
  return {
    filter: 'mine',
    runs: [
      { id: 1, time: '09:42', title: 'Tune Manaburn in a live playground', repo: 'misty-step/manaburn', status: 'review' },
      { id: 2, time: '09:18', title: 'Rank Scry results by recency', repo: 'misty-step/scry', status: 'running' },
      { id: 3, time: '08:57', title: 'Rotate preview credentials', repo: 'misty-step/overmind', status: 'failed' },
      { id: 4, time: '08:31', title: 'Bespoke 404 for mistystep.io', repo: 'misty-step/misty-step', status: 'review' },
      { id: 5, time: '07:50', title: 'Paginate archived traces', repo: 'misty-step/overmind', status: 'passed' },
      { id: 6, time: '07:06', title: 'Expire stale Spellbook additions', repo: 'misty-step/spellbook', status: 'passed' },
    ],
  }
}

/** Evidence for the run detail view: what was checked, with the observed output. */
export function detail(run) {
  const failed = run.status === 'failed'
  return {
    branch: `overmind/${String(run.id).padStart(4, '0')}-${run.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28).replace(/-$/, '')}`,
    model: run.id % 2 ? 'opus-5-5 · medium' : 'sonnet-5-5 · high',
    duration: `${18 + run.id * 7} min`,
    cost: `$${(2.4 + run.id * 1.35).toFixed(2)}`,
    evidence: [
      { label: 'Unit tests', ok: !failed, output: failed ? '✖ 2 of 41 failed\n  preview credential rotates on schedule\n  stale token is rejected' : 'ℹ tests 41\nℹ pass 41\nℹ fail 0\nℹ skipped 0' },
      { label: 'Headed browser walk', ok: !failed, output: failed ? 'Not run: tests failed first.' : '1440×900 and 390×844, Light and Dark\noverflow 0px · console errors 0' },
      { label: 'Blind verdict', ok: run.status === 'passed', output: run.status === 'passed' ? 'PASS — promises kept on the live preview.' : run.status === 'review' ? 'Waiting for your review.' : run.status === 'running' ? 'Queued after the browser walk.' : 'Blocked by failing tests.' },
    ],
  }
}

const needsMe = (run) => run.status === 'review' || run.status === 'failed'
const present = (run) => run.status !== 'archived'

export function visible(state) {
  return state.runs.filter((run) => present(run) && (state.filter === 'all' || needsMe(run)))
}
export function counts(state) {
  return { mine: state.runs.filter(needsMe).length, all: state.runs.filter(present).length }
}
export function reduceInbox(state, action) {
  switch (action.type) {
    case 'filter':
      return FILTERS.includes(action.filter) ? { ...state, filter: action.filter } : state
    case 'act': {
      const run = state.runs.find((r) => r.id === action.id)
      const next = run && STATUS[run.status]?.next
      if (!next) return state
      return { ...state, runs: state.runs.map((r) => (r === run ? { ...r, status: next } : r)) }
    }
    default:
      return state
  }
}
