import { api } from './api'

/** Answers given before sign-up live on the phone until the owner verifies their number. */
export type GuestAnswers = Record<string, { values: string[]; text: string }>

const KEY = 'ingage.onboarding'

export function loadGuestAnswers(): GuestAnswers {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as GuestAnswers) : {}
  } catch {
    return {}
  }
}

export function saveGuestAnswers(answers: GuestAnswers) {
  try {
    localStorage.setItem(KEY, JSON.stringify(answers))
  } catch {
    // Private mode or full storage: answers still live in memory for this visit.
  }
}

export function clearGuestAnswers() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
}

export const hasGuestAnswers = () => Object.keys(loadGuestAnswers()).length > 0

/** After sign-up, move the answers from the phone to the account. */
export async function uploadGuestAnswers() {
  const answers = loadGuestAnswers()
  if (!Object.keys(answers).length) return
  await api.post('interview/bulk', { answers })
  clearGuestAnswers()
}
