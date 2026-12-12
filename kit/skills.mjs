/** A small local selection of real Spellbook skills, and the search over them. */
export const SKILLS = Object.freeze([
  { name: 'design', shelf: 'Design', summary: 'Build, review or polish any UI, component, page or motion.', detail: 'DESIGN.md parity, one focus per screen, tactile interaction craft, animation build and audit, and a rendered anti-slop gate.' },
  { name: 'design-exploration', shelf: 'Design', summary: 'Explore new visual surfaces, redesigns or visual-system changes.', detail: 'Dispatch sized to blast radius, live variant prototypes behind a picker, and a blind design arena before a verdict.' },
  { name: 'design-extract', shelf: 'Design', summary: 'Learn a visual system from a URL, screenshot, video or artifact.', detail: 'Measure rendered evidence, write numeric craft rules, rebuild it in a live canvas and pixel-audit both viewports.' },
  { name: 'misty', shelf: 'Method', summary: 'Reconcile any nontrivial change against present-tense intent.', detail: 'Active Folio to code reconciliation, information-hiding modules, explicit state machines and subtract-and-inline.' },
  { name: 'verify', shelf: 'Verification', summary: 'Act as the real user on the live artifact and try to break it.', detail: 'Return PASS or FAIL with observed proof; block only on broken promises, security or data flaws, or regressions.' },
  { name: 'eval-engineering', shelf: 'Verification', summary: 'Design, calibrate or run evals and A/B comparisons.', detail: 'Error analysis before rubrics, binary state grading, judge calibration and mutation testing.' },
  { name: 'research', shelf: 'Research', summary: 'Survey real approaches before locking a capability or dependency.', detail: 'Fold in, resurrect or start fresh, with a primary-source survey of three or more approaches.' },
  { name: 'reflect', shelf: 'Reflection', summary: 'Run a cold-reader retro after a significant session.', detail: 'Trace mining for recurring failures and pruning loops that graduate lessons into checks or deletions.' },
  { name: 'present', shelf: 'Communication', summary: 'Hand work back to a human, reader first.', detail: 'Progressive disclosure, self-contained interactive briefings and snapshots of a repository’s real anatomy.' },
  { name: 'overmind', shelf: 'Method', summary: 'Write intents for, dispatch through and judge factory runs.', detail: 'One concern per intent, a recompile test for intent files, and blind verdict judging of archived traces.' },
  { name: 'system1-decisions', shelf: 'Method', summary: 'Classify, triage, route or gate with calibrated decision models.', detail: 'Truth tables stay in code; only the uncertain middle band escalates to slower agents.' },
  { name: 'nano-banana-3', shelf: 'Design', summary: 'Generate or edit an earned bespoke image.', detail: 'A standalone image CLI with per-arm spend caps, a JSONL ledger and media craft rules.' },
  { name: 'socratic-tutor', shelf: 'Communication', summary: 'Teach, quiz or drill a topic to mastery.', detail: 'Diagnostic placement, a skill map with levels 0–5, spaced review and a final assessment.' },
  { name: 'boat', shelf: 'Operations', summary: 'Create, fork and drive cloud sandboxes from a sandbox.', detail: 'Lifecycle, SSH, desktop, prompts, file copy, port forwarding and hosted previews.' },
])

const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/**
 * Every query word must appear in a skill's name, shelf, summary or detail.
 * Name hits rank first. An empty query returns the whole selection.
 */
export function search(query, skills = SKILLS) {
  const terms = words(query)
  if (!terms.length) return skills.slice()
  const scored = []
  for (const skill of skills) {
    const name = words(skill.name)
    const body = words(`${skill.shelf} ${skill.summary} ${skill.detail}`)
    let score = 0
    for (const term of terms) {
      const inName = name.some((w) => w.startsWith(term))
      const inBody = body.some((w) => w.startsWith(term))
      if (!inName && !inBody) { score = -1; break }
      score += inName ? 3 : 1
    }
    if (score > 0) scored.push([score, skill])
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, skill]) => skill)
}

/** Split `text` into plain and matched runs so the UI can mark hits without markup strings. */
export function highlight(text, query) {
  const terms = words(query)
  if (!terms.length) return [{ text, hit: false }]
  const runs = []
  const pattern = /[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu
  for (const [part] of text.matchAll(pattern)) {
    const lower = part.toLowerCase()
    const term = terms.find((t) => lower.startsWith(t))
    if (term) {
      runs.push({ text: part.slice(0, term.length), hit: true })
      if (part.length > term.length) runs.push({ text: part.slice(term.length), hit: false })
    } else runs.push({ text: part, hit: false })
  }
  return runs
}
