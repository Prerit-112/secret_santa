export type IdeaRequest = {
  recipientName: string
  budget: number
  currency: string
  wishlist: { title: string; notes?: string; url?: string }[]
}

export type GiftIdea = {
  title: string
  reason: string
  approxPrice?: string
}

const MODEL = 'gemini-3.5-flash-lite'

export async function generateGiftIdeas(
  apiKey: string,
  input: IdeaRequest,
): Promise<GiftIdea[]> {
  const wishlistText =
    input.wishlist.length === 0
      ? 'No wishlist items yet — suggest thoughtful general gifts.'
      : input.wishlist
          .map(
            (w, i) =>
              `${i + 1}. ${w.title}${w.notes ? ` (${w.notes})` : ''}${w.url ? ` link:${w.url}` : ''}`,
          )
          .join('\n')

  const prompt = `You are a warm, practical Secret Santa gift advisor for a family.
Recipient: ${input.recipientName}
Budget: ${input.budget} ${input.currency} (stay at or under budget)
Wishlist:
${wishlistText}

Return ONLY valid JSON (no markdown) with this shape:
{"ideas":[{"title":"string","reason":"string","approxPrice":"string"}]}

Give 4 creative, buyable gift ideas. Prefer wishlist themes. Keep reasons short and kind.`

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Gemini error: ${errText}`)
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }

  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Gemini returned an empty response.')

  const parsed = JSON.parse(text) as { ideas?: GiftIdea[] }
  if (!parsed.ideas?.length) throw new Error('No ideas in Gemini response.')
  return parsed.ideas.slice(0, 5)
}

export function buildNotifyEmail(body: {
  type: string
  eventName: string
  recipientName?: string
  santaName?: string
  budget?: number
  currency?: string
  participantPath?: string
}): { subject: string; html: string } {
  if (body.type === 'wishlist_updated') {
    return {
      subject: `Wishlist update in ${body.eventName}`,
      html: `<p>Good news — <strong>${body.recipientName}</strong> updated their wishlist for <strong>${body.eventName}</strong>.</p>
             <p>Budget reminder: ${body.budget} ${body.currency}</p>
             <p>Open your Secret Santa link to take a look. Ho ho ho!</p>`,
    }
  }
  if (body.type === 'gift_bought') {
    return {
      subject: `Gift progress in ${body.eventName}`,
      html: `<p><strong>${body.santaName}</strong> marked their Secret Santa gift as bought for <strong>${body.eventName}</strong>.</p>
             <p>The magic is coming together!</p>`,
    }
  }
  const linkHtml = body.participantPath
    ? `<p><a href="${body.participantPath}">Open your private Secret Santa page</a> to see their wishlist.</p>`
    : `<p>Open your private link in the app to see their wishlist.</p>`
  return {
    subject: `Your Secret Santa assignment — ${body.eventName}`,
    html: `<p>The draw is locked for <strong>${body.eventName}</strong>!</p>
           <p>You’re getting a gift for <strong>${body.recipientName}</strong>.</p>
           <p>Budget: ${body.budget} ${body.currency}</p>
           ${linkHtml}`,
  }
}
