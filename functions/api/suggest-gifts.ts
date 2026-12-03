type Env = { GEMINI_API_KEY: string }

const MODEL = 'gemini-3.5-flash-lite'

export const onRequestPost = async (context: {
  request: Request
  env: Env
}) => {
  try {
    const apiKey = context.env.GEMINI_API_KEY
    if (!apiKey) {
      return Response.json(
        { error: 'GEMINI_API_KEY is not configured on the server.' },
        { status: 500 },
      )
    }

    const input = (await context.request.json()) as {
      recipientName: string
      budget: number
      currency: string
      wishlist: { title: string; notes?: string; url?: string }[]
    }

    const wishlistText =
      input.wishlist?.length === 0
        ? 'No wishlist items yet — suggest thoughtful general gifts.'
        : (input.wishlist || [])
            .map(
              (w, i) =>
                `${i + 1}. ${w.title}${w.notes ? ` (${w.notes})` : ''}`,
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
      return Response.json({ error: errText }, { status: 500 })
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) {
      return Response.json({ error: 'Empty Gemini response' }, { status: 500 })
    }

    const parsed = JSON.parse(text) as {
      ideas: { title: string; reason: string; approxPrice?: string }[]
    }

    return Response.json({ ideas: parsed.ideas?.slice(0, 5) || [] })
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Suggest failed' },
      { status: 500 },
    )
  }
}
