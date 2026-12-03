import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActivityFeed } from '../components/ActivityFeed'
import { BudgetBanner } from '../components/BudgetBanner'
import { WishlistEditor } from '../components/WishlistEditor'
import {
  markGiftBought,
  resolveToken,
  updateWishlist,
} from '../lib/store'
import { suggestGiftIdeas } from '../lib/suggest'
import type { GiftIdea, SecretSantaEvent } from '../types'

export function ParticipantHome() {
  const { token } = useParams()
  const [event, setEvent] = useState<SecretSantaEvent | null>(null)
  const [participantId, setParticipantId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [ideas, setIdeas] = useState<GiftIdea[]>([])
  const [ideasBusy, setIdeasBusy] = useState(false)
  const [ideasError, setIdeasError] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    const resolved = await resolveToken(token)
    if (!resolved || resolved.role !== 'participant' || !resolved.participantId) {
      setEvent(null)
      setParticipantId(null)
      setError(
        resolved?.role === 'organizer'
          ? 'This looks like an organizer link. Open it from the organizer page instead.'
          : 'Invite not found. It may have been removed, or you need the same browser / Supabase sync.',
      )
      return
    }
    const stillOnList = resolved.event.participants.some(
      (p) => p.id === resolved.participantId,
    )
    if (!stillOnList) {
      setEvent(null)
      setParticipantId(null)
      setError('You were removed from this Secret Santa circle.')
      return
    }
    setEvent(resolved.event)
    setParticipantId(resolved.participantId)
    setError('')
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const me = useMemo(
    () => event?.participants.find((p) => p.id === participantId),
    [event, participantId],
  )

  const assignment = useMemo(() => {
    if (!event || !participantId || !event.drawLockedAt) return null
    const row = event.assignments.find((a) => a.santaId === participantId)
    if (!row) return null
    const recipient = event.participants.find((p) => p.id === row.recipientId)
    return recipient || null
  }, [event, participantId])

  async function saveWishlist(items: Parameters<typeof updateWishlist>[2]) {
    if (!event || !participantId) return
    const updated = await updateWishlist(event.id, participantId, items)
    setEvent(updated)
  }

  async function toggleBought() {
    if (!event || !participantId || !me) return
    setEvent(await markGiftBought(event.id, participantId, !me.giftBought))
  }

  async function onSuggest() {
    if (!event || !assignment) return
    setIdeasBusy(true)
    setIdeasError('')
    try {
      const result = await suggestGiftIdeas({
        recipientName: assignment.name,
        budget: event.budget,
        currency: event.currency,
        wishlist: assignment.wishlist,
      })
      setIdeas(result)
    } catch (err) {
      setIdeasError(err instanceof Error ? err.message : 'Could not suggest ideas')
    } finally {
      setIdeasBusy(false)
    }
  }

  if (error && !event) {
    return (
      <div className="app-shell">
        <div className="panel error">{error}</div>
        <Link className="btn btn-ghost" to="/">
          Back home
        </Link>
      </div>
    )
  }

  if (!event || !me) {
    return (
      <div className="app-shell">
        <div className="panel">Shaking the snow globe…</div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <div className="topbar">
        <Link className="mini-brand" to="/">
          ❄ Secret Santa
        </Link>
        <span className="status-pill status-open">Hi, {me.name}</span>
      </div>

      <div className="stack">
        <section className="panel stack">
          <h2>{event.name}</h2>
          <p className="panel-muted">
            Your private page — wishlists, budget, and your assignment stay here.
          </p>
          <BudgetBanner
            budget={event.budget}
            currency={event.currency}
            deadline={event.deadline}
          />
        </section>

        <div className="grid-2">
          <section className="panel">
            <h3>Your wishlist</h3>
            <p className="panel-muted">
              Help your Santa out. Keep it within the family budget.
            </p>
            <WishlistEditor items={me.wishlist} onSave={saveWishlist} />
          </section>

          <div className="stack">
            <section className="panel stack">
              <h3>Your assignment</h3>
              {!event.drawLockedAt ? (
                <p className="empty">
                  The draw isn’t locked yet. Hang your stocking and check back
                  soon.
                </p>
              ) : assignment ? (
                <>
                  <div className="list-item">
                    <div>
                      <h4>You’re Santa for {assignment.name}</h4>
                      <p>
                        {assignment.wishlist.length
                          ? `${assignment.wishlist.length} wish${assignment.wishlist.length === 1 ? '' : 'es'} waiting`
                          : 'No wishes yet — use gift ideas below'}
                      </p>
                    </div>
                  </div>

                  <ul className="list">
                    {assignment.wishlist.map((item) => (
                      <li className="list-item" key={item.id}>
                        <div>
                          <h4>{item.title}</h4>
                          {item.notes ? <p>{item.notes}</p> : null}
                          {item.url ? (
                            <p>
                              <a href={item.url} target="_blank" rel="noreferrer">
                                Open link
                              </a>
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className={`btn ${me.giftBought ? 'btn-soft' : 'btn-primary'}`}
                    onClick={() => void toggleBought()}
                  >
                    {me.giftBought ? 'Gift marked bought ✓' : 'Mark gift as bought'}
                  </button>

                  <div className="stack">
                    <button
                      type="button"
                      className="btn btn-gold"
                      disabled={ideasBusy}
                      onClick={() => void onSuggest()}
                    >
                      {ideasBusy
                        ? 'Asking the elves…'
                        : 'Suggest gift ideas (Gemini)'}
                    </button>
                    {ideasError ? <div className="error">{ideasError}</div> : null}
                    {ideas.length ? (
                      <div className="idea-grid">
                        {ideas.map((idea) => (
                          <div className="idea-card" key={idea.title}>
                            <h4>{idea.title}</h4>
                            <p>{idea.reason}</p>
                            {idea.approxPrice ? (
                              <p>
                                <strong>~{idea.approxPrice}</strong>
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="error">Assignment missing — ask the organizer.</p>
              )}
            </section>

            <section className="panel">
              <h3>Family activity</h3>
              <ActivityFeed
                items={event.activity.filter(
                  (a) =>
                    a.type === 'draw_locked' ||
                    a.type === 'wishlist_updated' ||
                    a.type === 'gift_bought',
                )}
              />
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
