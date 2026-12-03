import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActivityFeed } from '../components/ActivityFeed'
import { BudgetBanner } from '../components/BudgetBanner'
import {
  addParticipant,
  lockDraw,
  removeParticipant,
  resolveToken,
  setExclusions,
  updateBudget,
} from '../lib/store'
import type { Exclusion, SecretSantaEvent } from '../types'

export function OrganizerDashboard() {
  const { token } = useParams()
  const [event, setEvent] = useState<SecretSantaEvent | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [newPerson, setNewPerson] = useState({ name: '', email: '' })
  const [excludeA, setExcludeA] = useState('')
  const [excludeB, setExcludeB] = useState('')
  const [budget, setBudget] = useState(0)
  const [deadline, setDeadline] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    const resolved = await resolveToken(token)
    if (!resolved || resolved.role !== 'organizer') {
      setError('Organizer link not found on this device (or Supabase).')
      setEvent(null)
      return
    }
    setEvent(resolved.event)
    setBudget(resolved.event.budget)
    setDeadline(resolved.event.deadline || '')
    setError('')
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const exclusionLabel = useMemo(() => {
    if (!event) return []
    return event.exclusions.map((ex) => {
      const a = event.participants.find((p) => p.id === ex.a)?.name || '?'
      const b = event.participants.find((p) => p.id === ex.b)?.name || '?'
      return { ...ex, label: `${a} ↔ ${b}` }
    })
  }, [event])

  async function copy(text: string) {
    await navigator.clipboard.writeText(text)
    setNotice('Copied to clipboard')
    setTimeout(() => setNotice(''), 2000)
  }

  async function onAddPerson(e: React.FormEvent) {
    e.preventDefault()
    if (!event || !newPerson.name.trim()) return
    setBusy(true)
    setError('')
    try {
      const updated = await addParticipant(event.id, newPerson)
      setEvent(updated)
      setNewPerson({ name: '', email: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add person')
    } finally {
      setBusy(false)
    }
  }

  async function onRemove(id: string) {
    if (!event) return
    setBusy(true)
    try {
      setEvent(await removeParticipant(event.id, id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove')
    } finally {
      setBusy(false)
    }
  }

  async function onAddExclusion(e: React.FormEvent) {
    e.preventDefault()
    if (!event || !excludeA || !excludeB || excludeA === excludeB) return
    const next: Exclusion[] = [
      ...event.exclusions.filter(
        (ex) =>
          !(
            (ex.a === excludeA && ex.b === excludeB) ||
            (ex.a === excludeB && ex.b === excludeA)
          ),
      ),
      { a: excludeA, b: excludeB },
    ]
    setBusy(true)
    try {
      setEvent(await setExclusions(event.id, next))
      setExcludeA('')
      setExcludeB('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save exclusion')
    } finally {
      setBusy(false)
    }
  }

  async function onRemoveExclusion(ex: Exclusion) {
    if (!event) return
    const next = event.exclusions.filter(
      (item) => !(item.a === ex.a && item.b === ex.b),
    )
    setEvent(await setExclusions(event.id, next))
  }

  async function onSaveBudget(e: React.FormEvent) {
    e.preventDefault()
    if (!event) return
    setEvent(await updateBudget(event.id, Number(budget), deadline || undefined))
    setNotice('Budget updated')
    setTimeout(() => setNotice(''), 2000)
  }

  async function onDraw() {
    if (!event) return
    if (
      !window.confirm(
        'Lock the draw now? Assignments will be created and cannot be unlocked from the app.',
      )
    ) {
      return
    }
    setBusy(true)
    setError('')
    try {
      setEvent(await lockDraw(event.id))
      setNotice('Draw locked — private links now show assignments.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draw failed')
    } finally {
      setBusy(false)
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

  if (!event) {
    return (
      <div className="app-shell">
        <div className="panel">Warming up the fireplace…</div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <div className="topbar">
        <Link className="mini-brand" to="/">
          ❄ Secret Santa
        </Link>
        <span
          className={`status-pill ${event.drawLockedAt ? 'status-locked' : 'status-open'}`}
        >
          {event.drawLockedAt ? 'Draw locked' : 'Draw open'}
        </span>
      </div>

      <div className="stack">
        <section className="panel">
          <h2>{event.name}</h2>
          <p className="panel-muted">
            Share each person’s private link. Only they can see who they buy for.
          </p>
          <BudgetBanner
            budget={event.budget}
            currency={event.currency}
            deadline={event.deadline}
          />
          {notice ? <div className="success">{notice}</div> : null}
          {error ? <div className="error">{error}</div> : null}
        </section>

        <div className="grid-2">
          <section className="panel stack">
            <h3>Participants & invites</h3>
            <ul className="list">
              {event.participants.map((p) => {
                const link = `${origin}/p/${p.inviteToken}`
                return (
                  <li className="list-item" key={p.id}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4>
                        {p.name}{' '}
                        {p.giftBought ? (
                          <span className="status-pill status-locked">Gift bought</span>
                        ) : null}
                      </h4>
                      <p>{p.email || 'No email'}</p>
                      <div className="copy-row" style={{ marginTop: '0.5rem' }}>
                        <input readOnly value={link} />
                        <button
                          type="button"
                          className="btn btn-soft btn-small"
                          onClick={() => void copy(link)}
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                    {!event.drawLockedAt ? (
                      <button
                        type="button"
                        className="btn btn-soft btn-small"
                        disabled={busy}
                        onClick={() => void onRemove(p.id)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>

            {!event.drawLockedAt ? (
              <form className="stack" onSubmit={(e) => void onAddPerson(e)}>
                <div className="form-row two">
                  <label>
                    Name
                    <input
                      value={newPerson.name}
                      onChange={(e) =>
                        setNewPerson((p) => ({ ...p, name: e.target.value }))
                      }
                      required
                    />
                  </label>
                  <label>
                    Email
                    <input
                      type="email"
                      value={newPerson.email}
                      onChange={(e) =>
                        setNewPerson((p) => ({ ...p, email: e.target.value }))
                      }
                    />
                  </label>
                </div>
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  Add person
                </button>
              </form>
            ) : null}
          </section>

          <div className="stack">
            <section className="panel stack">
              <h3>Budget & deadline</h3>
              <form className="stack" onSubmit={(e) => void onSaveBudget(e)}>
                <div className="form-row two">
                  <label>
                    Budget
                    <input
                      type="number"
                      min={1}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Deadline
                    <input
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </label>
                </div>
                <button className="btn btn-soft" type="submit">
                  Save budget
                </button>
              </form>
            </section>

            <section className="panel stack">
              <h3>Exclusions</h3>
              <p className="panel-muted">
                People who shouldn’t draw each other (partners, etc.).
              </p>
              <ul className="list">
                {exclusionLabel.length === 0 ? (
                  <li className="empty">No exclusions yet.</li>
                ) : (
                  exclusionLabel.map((ex) => (
                    <li className="list-item" key={`${ex.a}-${ex.b}`}>
                      <h4>{ex.label}</h4>
                      {!event.drawLockedAt ? (
                        <button
                          type="button"
                          className="btn btn-soft btn-small"
                          onClick={() => void onRemoveExclusion(ex)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </li>
                  ))
                )}
              </ul>
              {!event.drawLockedAt ? (
                <form className="stack" onSubmit={(e) => void onAddExclusion(e)}>
                  <div className="form-row two">
                    <label>
                      Person A
                      <select
                        value={excludeA}
                        onChange={(e) => setExcludeA(e.target.value)}
                        required
                      >
                        <option value="">Select</option>
                        {event.participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Person B
                      <select
                        value={excludeB}
                        onChange={(e) => setExcludeB(e.target.value)}
                        required
                      >
                        <option value="">Select</option>
                        {event.participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button className="btn btn-soft" type="submit" disabled={busy}>
                    Add exclusion
                  </button>
                </form>
              ) : null}
            </section>

            <section className="panel stack">
              <h3>Draw</h3>
              {event.drawLockedAt ? (
                <div className="success">
                  Locked {new Date(event.drawLockedAt).toLocaleString()}. Each
                  participant can open their link to see their recipient.
                </div>
              ) : (
                <>
                  <p className="panel-muted">
                    When everyone is on the list, lock a fair random draw.
                  </p>
                  <button
                    type="button"
                    className="btn btn-gold"
                    disabled={busy || event.participants.length < 2}
                    onClick={() => void onDraw()}
                  >
                    Draw & lock assignments
                  </button>
                </>
              )}
            </section>

            <section className="panel">
              <h3>Activity</h3>
              <ActivityFeed items={event.activity} />
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
