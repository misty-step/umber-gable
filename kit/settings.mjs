/** The Overmind settings example: field rules and validation. Pure; nothing is sent anywhere. */
export const SETTINGS_DEFAULTS = Object.freeze({
  name: 'Misty Step factory', email: '', model: 'opus-5-5', parallel: 4, policy: 'blind', notifyFailed: true, notifyReview: true, notifyPassed: false, archive: true,
})
export const MODELS = Object.freeze({ 'opus-5-5': 'Opus 5.5', 'sonnet-5-5': 'Sonnet 5.5', 'gpt-5.4': 'GPT-5.4', 'haiku-5-5': 'Haiku 5.5' })
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Field name → message for every rule a value breaks; an empty object means it can be saved. */
export function validate(values) {
  const errors = {}
  const name = String(values.name ?? '').trim()
  if (!name) errors.name = 'Name the workspace.'
  else if (name.length > 48) errors.name = `Keep it to 48 characters (now ${name.length}).`
  const email = String(values.email ?? '').trim()
  const wantsMail = values.notifyFailed || values.notifyReview || values.notifyPassed
  if (wantsMail && !email) errors.email = 'Add an email for the notifications you chose, or turn them off.'
  else if (email && !EMAIL.test(email)) errors.email = 'Use a full address, like ops@example.com.'
  if (!Object.hasOwn(MODELS, values.model)) errors.model = 'Choose a model.'
  const parallel = Number(values.parallel)
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 12) errors.parallel = 'Between 1 and 12 runs.'
  if (!['blind', 'owner', 'none'].includes(values.policy)) errors.policy = 'Choose a review policy.'
  return errors
}
