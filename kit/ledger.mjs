/** The Overmind ledger example: a dense table of runs, filtered and sorted. Pure. */
const REPOS = ['misty-step/manaburn', 'misty-step/overmind', 'misty-step/scry', 'misty-step/spellbook', 'misty-step/misty-step', 'misty-step/chrondle']
const MODELS = ['opus-5-5', 'sonnet-5-5', 'gpt-5.4', 'haiku-5-5']
const STATES = ['passed', 'passed', 'failed', 'passed', 'review', 'passed', 'running']
const TITLES = [
  'Tune Manaburn across real pages', 'Paginate archived traces', 'Rank Scry results by recency', 'Expire stale Spellbook additions',
  'Bespoke 404 for mistystep.io', 'Daily puzzle rollover at midnight UTC', 'Rotate preview credentials', 'Cache skill search index',
  'Blind verdict for factory run', 'Split inbox by repository', 'Trim field shader cost on phones', 'Retry flaky browser check',
  'Show cost per run in the ledger', 'Dark contour field for Advisory', 'Validate settings before save', 'Keyboard reach for the table',
  'Export design values as CSS', 'Stream run logs into detail view', 'Fix focus ring on search', 'Move theme bootstrap ahead of CSS',
  'Count tokens per evidence step', 'Archive passed runs after a week', 'Add reduced-motion still frame', 'Contrast check on accent text',
]
// Deterministic so every visitor sees the same ledger.
export const LEDGER = Object.freeze(TITLES.map((title, i) => Object.freeze({
  id: `r-${String(4180 - i * 7).padStart(4, '0')}`,
  title,
  repo: REPOS[(i * 5) % REPOS.length],
  model: MODELS[(i * 3) % MODELS.length],
  status: STATES[i % STATES.length],
  minutes: 4 + ((i * 37) % 61),
  cost: Math.round((0.4 + ((i * 53) % 97) / 10) * 100) / 100,
  started: `12-${String(12 - Math.floor(i / 4)).padStart(2, '0')} ${String(23 - ((i * 5) % 14)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`,
})))
export const COLUMNS = Object.freeze([
  { key: 'id', label: 'Run', numeric: false },
  { key: 'title', label: 'Title', numeric: false },
  { key: 'repo', label: 'Repository', numeric: false },
  { key: 'model', label: 'Model', numeric: false },
  { key: 'status', label: 'Status', numeric: false },
  { key: 'minutes', label: 'Minutes', numeric: true },
  { key: 'cost', label: 'Cost', numeric: true },
  { key: 'started', label: 'Started', numeric: true },
])
export const table = () => ({ query: '', status: 'all', sort: 'started', dir: 'desc' })

export function reduceTable(state, action) {
  switch (action.type) {
    case 'query': return { ...state, query: String(action.value ?? '') }
    case 'status': return { ...state, status: ['all', 'passed', 'failed', 'review', 'running'].includes(action.value) ? action.value : state.status }
    case 'sort': {
      if (!COLUMNS.some((c) => c.key === action.key)) return state
      if (state.sort === action.key) return { ...state, dir: state.dir === 'asc' ? 'desc' : 'asc' }
      return { ...state, sort: action.key, dir: COLUMNS.find((c) => c.key === action.key).numeric ? 'desc' : 'asc' }
    }
    case 'clear': return { ...state, query: '', status: 'all' }
    default: return state
  }
}
export function rows(state, all = LEDGER) {
  const words = state.query.toLowerCase().split(/\s+/).filter(Boolean)
  const out = all.filter((r) => (state.status === 'all' || r.status === state.status)
    && words.every((w) => `${r.id} ${r.title} ${r.repo} ${r.model}`.toLowerCase().includes(w)))
  const sign = state.dir === 'asc' ? 1 : -1
  return out.sort((a, b) => {
    const x = a[state.sort]
    const y = b[state.sort]
    return sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) || a.id.localeCompare(b.id)
  })
}
export const totals = (list) => ({
  runs: list.length,
  minutes: list.reduce((n, r) => n + r.minutes, 0),
  cost: Math.round(list.reduce((n, r) => n + r.cost, 0) * 100) / 100,
})
