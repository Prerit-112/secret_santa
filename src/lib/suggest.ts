import type { GiftIdea, WishlistItem } from '../types'

export async function suggestGiftIdeas(input: {
  recipientName: string
  budget: number
  currency: string
  wishlist: WishlistItem[]
}): Promise<GiftIdea[]> {
  const res = await fetch('/api/suggest-gifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const raw = await res.text()
  let data: { ideas?: GiftIdea[]; error?: string } = {}
  try {
    data = JSON.parse(raw) as { ideas?: GiftIdea[]; error?: string }
  } catch {
    throw new Error(raw || 'Could not fetch gift ideas.')
  }
  if (!res.ok) {
    throw new Error(data.error || 'Could not fetch gift ideas.')
  }
  return data.ideas || []
}
