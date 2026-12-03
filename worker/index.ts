import { buildNotifyEmail, generateGiftIdeas } from '../server/gemini'

export interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  GEMINI_API_KEY?: string
  RESEND_API_KEY?: string
  NOTIFY_FROM_EMAIL?: string
}

async function handleSuggestGifts(request: Request, env: Env): Promise<Response> {
  try {
    const apiKey = env.GEMINI_API_KEY
    if (!apiKey) {
      return Response.json(
        { error: 'GEMINI_API_KEY is not configured on the server.' },
        { status: 500 },
      )
    }

    const input = (await request.json()) as {
      recipientName: string
      budget: number
      currency: string
      wishlist: { title: string; notes?: string; url?: string }[]
    }

    const ideas = await generateGiftIdeas(apiKey, {
      recipientName: input.recipientName,
      budget: input.budget,
      currency: input.currency,
      wishlist: input.wishlist || [],
    })

    return Response.json({ ideas })
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Suggest failed' },
      { status: 500 },
    )
  }
}

async function handleNotify(request: Request, env: Env): Promise<Response> {
  try {
    const body = (await request.json()) as {
      type: string
      to: string | string[]
      eventName: string
      recipientName?: string
      santaName?: string
      budget?: number
      currency?: string
      participantPath?: string
    }

    const resendKey = env.RESEND_API_KEY
    if (!resendKey) {
      return Response.json({ ok: true, delivered: false })
    }

    const email = buildNotifyEmail(body)
    const recipients = Array.isArray(body.to) ? body.to : [body.to]
    const from = env.NOTIFY_FROM_EMAIL || 'Secret Santa <onboarding@resend.dev>'

    for (const to of recipients) {
      if (!to) continue
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to,
          subject: email.subject,
          html: email.html,
        }),
      })
      if (!sent.ok) {
        const detail = await sent.text()
        throw new Error(`Resend failed (${sent.status}): ${detail}`)
      }
    }

    return Response.json({ ok: true, delivered: true })
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Notify failed' },
      { status: 500 },
    )
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/suggest-gifts' && request.method === 'POST') {
      return handleSuggestGifts(request, env)
    }
    if (url.pathname === '/api/notify' && request.method === 'POST') {
      return handleNotify(request, env)
    }

    return env.ASSETS.fetch(request)
  },
}
