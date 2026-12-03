import type { SecretSantaEvent } from '../types'

const EVENT_KEY = (id: string) => `ss_event_${id}`
const INDEX_KEY = 'ss_event_index'
const TOKEN_KEY = (token: string) => `ss_token_${token}`

function readIndex(): string[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) || '[]') as string[]
  } catch {
    return []
  }
}

function writeIndex(ids: string[]) {
  localStorage.setItem(INDEX_KEY, JSON.stringify(ids))
}

export function localDeleteToken(accessToken: string): void {
  localStorage.removeItem(TOKEN_KEY(accessToken))
}

export function localSaveEvent(event: SecretSantaEvent): void {
  const previous = localGetEvent(event.id)
  if (previous) {
    const nextTokens = new Set([
      event.organizerToken,
      ...event.participants.map((p) => p.inviteToken),
    ])
    if (!nextTokens.has(previous.organizerToken)) {
      localDeleteToken(previous.organizerToken)
    }
    for (const p of previous.participants) {
      if (!nextTokens.has(p.inviteToken)) {
        localDeleteToken(p.inviteToken)
      }
    }
  }

  localStorage.setItem(EVENT_KEY(event.id), JSON.stringify(event))
  const index = readIndex()
  if (!index.includes(event.id)) {
    writeIndex([event.id, ...index])
  }
  localStorage.setItem(TOKEN_KEY(event.organizerToken), JSON.stringify({
    eventId: event.id,
    role: 'organizer',
  }))
  for (const p of event.participants) {
    localStorage.setItem(TOKEN_KEY(p.inviteToken), JSON.stringify({
      eventId: event.id,
      role: 'participant',
      participantId: p.id,
    }))
  }
}

export function localGetEvent(id: string): SecretSantaEvent | null {
  const raw = localStorage.getItem(EVENT_KEY(id))
  if (!raw) return null
  try {
    return JSON.parse(raw) as SecretSantaEvent
  } catch {
    return null
  }
}

export function localGetByToken(accessToken: string): {
  event: SecretSantaEvent
  role: 'organizer' | 'participant'
  participantId?: string
} | null {
  const raw = localStorage.getItem(TOKEN_KEY(accessToken))
  if (!raw) return null
  try {
    const meta = JSON.parse(raw) as {
      eventId: string
      role: 'organizer' | 'participant'
      participantId?: string
    }
    const event = localGetEvent(meta.eventId)
    if (!event) return null
    if (meta.role === 'participant') {
      const stillOnList = event.participants.some(
        (p) => p.id === meta.participantId && p.inviteToken === accessToken,
      )
      if (!stillOnList) {
        localDeleteToken(accessToken)
        return null
      }
    }
    return { event, role: meta.role, participantId: meta.participantId }
  } catch {
    return null
  }
}

export function localListEvents(): SecretSantaEvent[] {
  return readIndex()
    .map((id) => localGetEvent(id))
    .filter((e): e is SecretSantaEvent => Boolean(e))
}
