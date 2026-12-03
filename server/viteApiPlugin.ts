import type { Plugin } from 'vite'
import { buildNotifyEmail, generateGiftIdeas } from './gemini.ts'

function readBody(req: import('http').IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.from(c)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

export function viteApiPlugin(): Plugin {
  return {
    name: 'secret-santa-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.method) return next()

        if (req.url.startsWith('/api/suggest-gifts') && req.method === 'POST') {
          try {
            const apiKey = process.env.GEMINI_API_KEY
            if (!apiKey) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(
                JSON.stringify({
                  error:
                    'GEMINI_API_KEY is missing. Add it to your .env file (see .env.example).',
                }),
              )
              return
            }
            const raw = await readBody(req)
            const input = JSON.parse(raw)
            const ideas = await generateGiftIdeas(apiKey, input)
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ideas }))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Suggest failed',
              }),
            )
          }
          return
        }

        if (req.url.startsWith('/api/notify') && req.method === 'POST') {
          try {
            const raw = await readBody(req)
            const body = JSON.parse(raw) as {
              type: string
              to: string | string[]
              eventName: string
              recipientName?: string
              santaName?: string
              budget?: number
              currency?: string
              participantPath?: string
            }

            const resendKey = process.env.RESEND_API_KEY
            const from = process.env.NOTIFY_FROM_EMAIL || 'Secret Santa <onboarding@resend.dev>'

            if (!resendKey) {
              console.info('[notify] RESEND_API_KEY not set; logged only:', body)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, delivered: false }))
              return
            }

            const email = buildNotifyEmail(body)
            const recipients = Array.isArray(body.to) ? body.to : [body.to]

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

            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, delivered: true }))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Notify failed',
              }),
            )
          }
          return
        }

        next()
      })
    },
  }
}
