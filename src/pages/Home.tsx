import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { listLocalEvents, resolveToken } from '../lib/store'
import type { SecretSantaEvent } from '../types'

export function Home() {
  const navigate = useNavigate()
  const [tokenInput, setTokenInput] = useState('')
  const [recent, setRecent] = useState<SecretSantaEvent[]>([])
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    void listLocalEvents().then(setRecent)
  }, [])

  async function openToken(e: React.FormEvent) {
    e.preventDefault()
    const value = tokenInput.trim()
    if (!value) return
    setJoinError('')

    if (value.startsWith('http') || value.includes('/')) {
      try {
        const url = new URL(value, window.location.origin)
        navigate(url.pathname)
        return
      } catch {
        /* fall through and treat as bare token */
      }
    }

    setJoining(true)
    try {
      const resolved = await resolveToken(value)
      if (!resolved) {
        setJoinError(
          'Invite not found on this device. Paste the full link, or connect Supabase for family-wide sync.',
        )
        return
      }
      navigate(resolved.role === 'organizer' ? `/o/${value}` : `/p/${value}`)
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="app-shell">
      <section className="hero">
        <div className="brand-lockup">
          <p className="brand-mark">
            <span className="ornament">❄</span>
            Secret Santa
          </p>
          <p className="brand-tagline">
            A cozy family draw with wishlists, budget reminders, and a little
            North-Pole magic — free to host, lovely to use.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-gold" to="/create">
              Start a family draw
            </Link>
            <a className="btn btn-ghost" href="#join">
              I have a link
            </a>
          </div>
        </div>
        <div className="wreath" aria-hidden="true" />
      </section>

      <div className="grid-2">
        <section className="panel" id="join">
          <h2>Join with your invite</h2>
          <p className="panel-muted">
            Paste the private link or token you received from your family
            organizer.
          </p>
          <form className="stack" onSubmit={(e) => void openToken(e)}>
            <label>
              Invite link or token
              <input
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste link or token"
              />
            </label>
            {joinError ? <div className="error">{joinError}</div> : null}
            <button className="btn btn-primary" type="submit" disabled={joining}>
              {joining ? 'Looking up invite…' : 'Open my page'}
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>On this device</h2>
          <p className="panel-muted">
            Recent events saved in this browser. Add Supabase for family-wide
            sync across phones.
          </p>
          {recent.length === 0 ? (
            <p className="empty">No events yet. Start one and share the joy.</p>
          ) : (
            <ul className="list">
              {recent.slice(0, 5).map((event) => (
                <li className="list-item" key={event.id}>
                  <div>
                    <h4>{event.name}</h4>
                    <p>
                      {event.participants.length} people
                      {event.drawLockedAt ? ' · draw locked' : ' · draw open'}
                    </p>
                  </div>
                  <Link
                    className="btn btn-soft btn-small"
                    to={`/o/${event.organizerToken}`}
                  >
                    Organizer
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
