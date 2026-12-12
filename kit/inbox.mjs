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
