export type ActivityType =
  | 'wishlist_updated'
  | 'gift_bought'
  | 'draw_locked'
  | 'participant_joined'
  | 'participant_removed'
  | 'reminder_sent'

export interface WishlistItem {
  id: string
  title: string
  url?: string
  notes?: string
  updatedAt: string
}

export interface Participant {
  id: string
  name: string
  email: string
  inviteToken: string
  giftBought: boolean
  wishlist: WishlistItem[]
}

export interface Exclusion {
  a: string
  b: string
}

export interface Assignment {
  santaId: string
  recipientId: string
}

export interface ActivityItem {
  id: string
  type: ActivityType
  actorId?: string
  message: string
  createdAt: string
}

export interface SecretSantaEvent {
  id: string
  name: string
  budget: number
  currency: string
  deadline?: string
  organizerToken: string
  exclusions: Exclusion[]
  participants: Participant[]
  assignments: Assignment[]
  drawLockedAt?: string
  activity: ActivityItem[]
  createdAt: string
}

export interface GiftIdea {
  title: string
  reason: string
  approxPrice?: string
}
