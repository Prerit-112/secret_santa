import { useState } from 'react'
import { uid } from '../lib/id'
import type { WishlistItem } from '../types'

export function WishlistEditor({
  items,
  onSave,
}: {
  items: WishlistItem[]
  onSave: (items: WishlistItem[]) => Promise<void>
}) {
  const [draft, setDraft] = useState({ title: '', url: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function addItem(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) return
    setBusy(true)
    setError('')
    try {
      const next: WishlistItem[] = [
        ...items,
        {
          id: uid('w'),
          title: draft.title.trim(),
          url: draft.url.trim() || undefined,
          notes: draft.notes.trim() || undefined,
          updatedAt: new Date().toISOString(),
        },
      ]
      await onSave(next)
      setDraft({ title: '', url: '', notes: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  async function removeItem(id: string) {
    setBusy(true)
    setError('')
    try {
      await onSave(items.filter((i) => i.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      {error ? <div className="error">{error}</div> : null}

      <ul className="list">
        {items.length === 0 ? (
          <li className="empty">Add a few wishes so your Santa can smile.</li>
        ) : (
          items.map((item) => (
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
              <button
                type="button"
                className="btn btn-soft btn-small"
                disabled={busy}
                onClick={() => void removeItem(item.id)}
              >
                Remove
              </button>
            </li>
          ))
        )}
      </ul>

      <form className="stack" onSubmit={(e) => void addItem(e)}>
        <label>
          Wish title
          <input
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="Cozy socks, board game, tea set…"
            required
          />
        </label>
        <div className="form-row two">
          <label>
            Link (optional)
            <input
              value={draft.url}
              onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))}
              placeholder="https://"
            />
          </label>
          <label>
            Notes (optional)
            <input
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder="Colour, size, vibe…"
            />
          </label>
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Add to wishlist'}
        </button>
      </form>
    </div>
  )
}
