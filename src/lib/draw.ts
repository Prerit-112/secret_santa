import type { Exclusion, Participant } from '../types'

function isExcluded(
  santaId: string,
  recipientId: string,
  exclusions: Exclusion[],
): boolean {
  return exclusions.some(
    (e) =>
      (e.a === santaId && e.b === recipientId) ||
      (e.b === santaId && e.a === recipientId),
  )
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Fair derangement with pairwise exclusions. */
export function runDraw(
  participants: Participant[],
  exclusions: Exclusion[],
  maxAttempts = 5000,
): { santaId: string; recipientId: string }[] {
  if (participants.length < 2) {
    throw new Error('Need at least 2 participants to draw.')
  }

  const ids = participants.map((p) => p.id)

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const recipients = shuffle(ids)
    let valid = true

    for (let i = 0; i < ids.length; i += 1) {
      const santaId = ids[i]
      const recipientId = recipients[i]
      if (santaId === recipientId || isExcluded(santaId, recipientId, exclusions)) {
        valid = false
        break
      }
    }

    if (!valid) continue

    // Ensure it's a single permutation covering everyone (always true if lengths match)
    const used = new Set(recipients)
    if (used.size !== ids.length) continue

    return ids.map((santaId, i) => ({
      santaId,
      recipientId: recipients[i],
    }))
  }

  throw new Error(
    'Could not find a valid draw. Try loosening exclusions or adding participants.',
  )
}
