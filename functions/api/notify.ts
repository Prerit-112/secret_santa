type Env = {
  RESEND_API_KEY?: string
  NOTIFY_FROM_EMAIL?: string
}

function buildEmail(body: {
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

export const onRequestPost = async (context: {
  request: Request
  env: Env
}) => {
  try {
    const body = (await context.request.json()) as {
      type: string
      to: string | string[]
      eventName: string
      recipientName?: string
      santaName?: string
      budget?: number
      currency?: string
      participantPath?: string
    }

    const resendKey = context.env.RESEND_API_KEY
    if (!resendKey) {
      return Response.json({ ok: true, delivered: false })
    }

    const email = buildEmail(body)
    const recipients = Array.isArray(body.to) ? body.to : [body.to]
    const from =
      context.env.NOTIFY_FROM_EMAIL || 'Secret Santa <onboarding@resend.dev>'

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
