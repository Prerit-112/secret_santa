import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createEvent } from '../lib/store'

type Row = { name: string; email: string }

export function CreateEvent() {
  const navigate = useNavigate()
  const [name, setName] = useState('Family Secret Santa')
  const [budget, setBudget] = useState(1000)
  const [currency, setCurrency] = useState('INR')
  const [deadline, setDeadline] = useState('')
  const [people, setPeople] = useState<Row[]>([
    { name: '', email: '' },
    { name: '', email: '' },
    { name: '', email: '' },
  ])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updatePerson(index: number, patch: Partial<Row>) {
    setPeople((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const participants = people.filter((p) => p.name.trim())
    if (participants.length < 2) {
      setError('Add at least two people.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const event = await createEvent({
        name,
        budget: Number(budget),
        currency,
        deadline: deadline || undefined,
        participants,
      })
      navigate(`/o/${event.organizerToken}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create event')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <div className="topbar">
        <Link className="mini-brand" to="/">
          ❄ Secret Santa
        </Link>
      </div>

      <form className="panel stack" onSubmit={(e) => void onSubmit(e)}>
        <div>
          <h2>Start your family circle</h2>
          <p className="panel-muted">
            Set the budget, gather names, then share private links. The draw
            stays locked once you’re happy.
          </p>
        </div>

        {error ? <div className="error">{error}</div> : null}

        <div className="form-row two">
          <label>
            Event name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Gift deadline
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </label>
        </div>

        <div className="form-row two">
          <label>
            Budget amount
            <input
              type="number"
              min={1}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              required
            />
          </label>
          <label>
            Currency
            <input
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              maxLength={3}
              required
            />
          </label>
        </div>

        <div className="stack">
          <h3>Family members</h3>
          {people.map((person, index) => (
            <div className="form-row two" key={index}>
              <label>
                Name
                <input
                  value={person.name}
                  onChange={(e) => updatePerson(index, { name: e.target.value })}
                  placeholder="Name"
                />
              </label>
              <label>
                Email (for reminders)
                <input
                  type="email"
                  value={person.email}
                  onChange={(e) => updatePerson(index, { email: e.target.value })}
                  placeholder="email@example.com"
                />
              </label>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => setPeople((p) => [...p, { name: '', email: '' }])}
          >
            Add another person
          </button>
        </div>

        <button className="btn btn-gold" type="submit" disabled={busy}>
          {busy ? 'Wrapping it up…' : 'Create event'}
        </button>
      </form>
    </div>
  )
}
