import type {
  ActivityItem,
  Exclusion,
  Participant,
  SecretSantaEvent,
  WishlistItem,
} from '../types'
import { runDraw } from './draw'
import { token, uid } from './id'
import {
  localGetByToken,
  localGetEvent,
  localListEvents,
  localSaveEvent,
} from './localStore'
import { supabase, supabaseConfigured } from './supabase'

async function remoteUpsert(event: SecretSantaEvent): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.from('ss_events').upsert({
    id: event.id,
    organizer_token: event.organizerToken,
    data: event,
    updated_at: new Date().toISOString(),
  })
  if (error) throw error

  const tokenRows = [
    {
      token: event.organizerToken,
      event_id: event.id,
      role: 'organizer',
      participant_id: null as string | null,
    },
    ...event.participants.map((p) => ({
      token: p.inviteToken,
      event_id: event.id,
      role: 'participant',
      participant_id: p.id,
    })),
  ]

  const { error: tokenError } = await supabase
    .from('ss_tokens')
    .upsert(tokenRows)
  if (tokenError) throw tokenError

  const keepTokens = tokenRows.map((row) => row.token)
  const { data: existing, error: listError } = await supabase
    .from('ss_tokens')
    .select('token')
    .eq('event_id', event.id)
  if (listError) throw listError

  const stale = (existing ?? [])
    .map((row) => row.token as string)
    .filter((t) => !keepTokens.includes(t))
  if (stale.length) {
    const { error: deleteError } = await supabase
      .from('ss_tokens')
      .delete()
      .in('token', stale)
    if (deleteError) throw deleteError
  }
}

async function remoteGetEvent(id: string): Promise<SecretSantaEvent | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('ss_events')
    .select('data')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data?.data as SecretSantaEvent) ?? null
}

async function remoteGetByToken(accessToken: string): Promise<{
  event: SecretSantaEvent
  role: 'organizer' | 'participant'
  participantId?: string
} | null> {
  if (!supabase) return null
  const { data: row, error } = await supabase
    .from('ss_tokens')
    .select('event_id, role, participant_id')
    .eq('token', accessToken)
    .maybeSingle()
  if (error) throw error
  if (!row) return null
  const event = await remoteGetEvent(row.event_id)
  if (!event) return null
  return {
    event,
    role: row.role as 'organizer' | 'participant',
    participantId: row.participant_id ?? undefined,
  }
}

function pushActivity(
  event: SecretSantaEvent,
  item: Omit<ActivityItem, 'id' | 'createdAt'> & { createdAt?: string },
): SecretSantaEvent {
  const activity: ActivityItem = {
    id: uid('act'),
    createdAt: item.createdAt ?? new Date().toISOString(),
    type: item.type,
    actorId: item.actorId,
    message: item.message,
  }
  return {
    ...event,
    activity: [activity, ...event.activity].slice(0, 100),
  }
}

async function persist(event: SecretSantaEvent): Promise<SecretSantaEvent> {
  localSaveEvent(event)
  if (supabaseConfigured) {
    try {
      await remoteUpsert(event)
    } catch (err) {
      console.warn('Remote sync failed; saved locally.', err)
    }
  }
  return event
}

export async function createEvent(input: {
  name: string
  budget: number
  currency?: string
  deadline?: string
  participants: { name: string; email: string }[]
}): Promise<SecretSantaEvent> {
  const participants: Participant[] = input.participants.map((p) => ({
    id: uid('p'),
    name: p.name.trim(),
    email: p.email.trim(),
    inviteToken: token(),
    giftBought: false,
    wishlist: [],
  }))

  let event: SecretSantaEvent = {
    id: uid('evt'),
    name: input.name.trim(),
    budget: input.budget,
    currency: input.currency || 'INR',
    deadline: input.deadline || undefined,
    organizerToken: token(),
    exclusions: [],
    participants,
    assignments: [],
    activity: [],
    createdAt: new Date().toISOString(),
  }

  event = pushActivity(event, {
    type: 'participant_joined',
    message: `Event “${event.name}” created with ${participants.length} participants.`,
  })

  return persist(event)
}

export async function getEventById(id: string): Promise<SecretSantaEvent | null> {
  if (supabaseConfigured) {
    try {
      const remote = await remoteGetEvent(id)
      if (remote) {
        localSaveEvent(remote)
        return remote
      }
    } catch (err) {
      console.warn('Remote fetch failed; trying local.', err)
    }
  }
  return localGetEvent(id)
}

function sanitizeResolved(
  resolved: {
    event: SecretSantaEvent
    role: 'organizer' | 'participant'
    participantId?: string
  } | null,
): {
  event: SecretSantaEvent
  role: 'organizer' | 'participant'
  participantId?: string
} | null {
  if (!resolved) return null
  if (resolved.role === 'participant') {
    if (!resolved.participantId) return null
    const stillOnList = resolved.event.participants.some(
      (p) => p.id === resolved.participantId,
    )
    if (!stillOnList) return null
  }
  return resolved
}

export async function resolveToken(accessToken: string): Promise<{
  event: SecretSantaEvent
  role: 'organizer' | 'participant'
  participantId?: string
} | null> {
  if (supabaseConfigured) {
    try {
      const remote = await remoteGetByToken(accessToken)
      if (remote) {
        const valid = sanitizeResolved(remote)
        if (!valid) return null
        localSaveEvent(valid.event)
        return valid
      }
    } catch (err) {
      console.warn('Remote token resolve failed; trying local.', err)
    }
  }
  return sanitizeResolved(localGetByToken(accessToken))
}

export async function listLocalEvents(): Promise<SecretSantaEvent[]> {
  return localListEvents()
}

export async function updateEvent(
  eventId: string,
  updater: (event: SecretSantaEvent) => SecretSantaEvent,
): Promise<SecretSantaEvent> {
  const current = await getEventById(eventId)
  if (!current) throw new Error('Event not found.')
  return persist(updater(current))
}

export async function addParticipant(
  eventId: string,
  person: { name: string; email: string },
): Promise<SecretSantaEvent> {
  return updateEvent(eventId, (event) => {
    if (event.drawLockedAt) throw new Error('Draw is locked; cannot add people.')
    const participant: Participant = {
      id: uid('p'),
      name: person.name.trim(),
      email: person.email.trim(),
      inviteToken: token(),
      giftBought: false,
      wishlist: [],
    }
    return pushActivity(
      { ...event, participants: [...event.participants, participant] },
      {
        type: 'participant_joined',
        actorId: participant.id,
        message: `${participant.name} was added to the circle.`,
      },
    )
  })
}

export async function removeParticipant(
  eventId: string,
  participantId: string,
): Promise<SecretSantaEvent> {
  return updateEvent(eventId, (event) => {
    if (event.drawLockedAt) throw new Error('Draw is locked; cannot remove people.')
    const name =
      event.participants.find((p) => p.id === participantId)?.name || 'Someone'
    return pushActivity(
      {
        ...event,
        participants: event.participants.filter((p) => p.id !== participantId),
        exclusions: event.exclusions.filter(
          (e) => e.a !== participantId && e.b !== participantId,
        ),
      },
      {
        type: 'participant_removed',
        message: `${name} was removed from the circle.`,
      },
    )
  })
}

export async function setExclusions(
  eventId: string,
  exclusions: Exclusion[],
): Promise<SecretSantaEvent> {
  return updateEvent(eventId, (event) => {
    if (event.drawLockedAt) throw new Error('Draw is locked.')
    return { ...event, exclusions }
  })
}

export async function updateWishlist(
  eventId: string,
  participantId: string,
  wishlist: WishlistItem[],
): Promise<SecretSantaEvent> {
  const updated = await updateEvent(eventId, (event) => {
    const participants = event.participants.map((p) =>
      p.id === participantId ? { ...p, wishlist } : p,
    )
    const name =
      event.participants.find((p) => p.id === participantId)?.name || 'Someone'
    return pushActivity(
      { ...event, participants },
      {
        type: 'wishlist_updated',
        actorId: participantId,
        message: `${name} updated their wishlist.`,
      },
    )
  })

  void notifyWishlistUpdated(updated, participantId)
  return updated
}

export async function lockDraw(eventId: string): Promise<SecretSantaEvent> {
  const updated = await updateEvent(eventId, (event) => {
    if (event.drawLockedAt) throw new Error('Draw already locked.')
    const assignments = runDraw(event.participants, event.exclusions)
    return pushActivity(
      {
        ...event,
        assignments,
        drawLockedAt: new Date().toISOString(),
      },
      {
        type: 'draw_locked',
        message: 'The Secret Santa draw is locked. Assignments are ready!',
      },
    )
  })

  void notifyDrawLocked(updated)
  return updated
}

export async function markGiftBought(
  eventId: string,
  santaId: string,
  bought: boolean,
): Promise<SecretSantaEvent> {
  const updated = await updateEvent(eventId, (event) => {
    const participants = event.participants.map((p) =>
      p.id === santaId ? { ...p, giftBought: bought } : p,
    )
    const name =
      event.participants.find((p) => p.id === santaId)?.name || 'Someone'
    return pushActivity(
      { ...event, participants },
      {
        type: 'gift_bought',
        actorId: santaId,
        message: bought
          ? `${name} marked their gift as bought.`
          : `${name} unmarked their gift.`,
      },
    )
  })

  if (bought) void notifyGiftBought(updated, santaId)
  return updated
}

export async function updateBudget(
  eventId: string,
  budget: number,
  deadline?: string,
): Promise<SecretSantaEvent> {
  return updateEvent(eventId, (event) => ({
    ...event,
    budget,
    deadline: deadline || undefined,
  }))
}

async function postNotify(body: Record<string, unknown>): Promise<void> {
  try {
    await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (err) {
    console.warn('Notification skipped:', err)
  }
}

async function notifyWishlistUpdated(
  event: SecretSantaEvent,
  participantId: string,
): Promise<void> {
  const assignment = event.assignments.find((a) => a.recipientId === participantId)
  if (!assignment || !event.drawLockedAt) return
  const santa = event.participants.find((p) => p.id === assignment.santaId)
  const recipient = event.participants.find((p) => p.id === participantId)
  if (!santa?.email || !recipient) return

  await postNotify({
    type: 'wishlist_updated',
    to: santa.email,
    eventName: event.name,
    recipientName: recipient.name,
    budget: event.budget,
    currency: event.currency,
  })
}

async function notifyGiftBought(
  event: SecretSantaEvent,
  santaId: string,
): Promise<void> {
  const santa = event.participants.find((p) => p.id === santaId)
  if (!santa) return
  const emails = event.participants
    .filter((p) => p.id !== santaId && p.email)
    .map((p) => p.email)

  await postNotify({
    type: 'gift_bought',
    to: emails,
    eventName: event.name,
    santaName: santa.name,
  })
}

async function notifyDrawLocked(event: SecretSantaEvent): Promise<void> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : ''
  for (const assignment of event.assignments) {
    const santa = event.participants.find((p) => p.id === assignment.santaId)
    const recipient = event.participants.find((p) => p.id === assignment.recipientId)
    if (!santa?.email || !recipient) continue
    await postNotify({
      type: 'draw_locked',
      to: santa.email,
      eventName: event.name,
      recipientName: recipient.name,
      budget: event.budget,
      currency: event.currency,
      participantPath: origin
        ? `${origin}/p/${santa.inviteToken}`
        : `/p/${santa.inviteToken}`,
    })
  }
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${amount}`
  }
}
