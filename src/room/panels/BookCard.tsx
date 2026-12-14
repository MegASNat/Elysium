import { useState } from 'react'
import { feelingById } from '../../checkin/feelings'
import { updateSession } from '../../state/store'
import type { Session } from '../../state/types'

/**
 * A book taken off the shelf: the day she started anyway, how she felt before and after,
 * and her note to future her. She can (re)name it here too.
 */
export function BookCard({ session, onClose }: { session: Session; onClose: () => void }) {
  const feeling = feelingById(session.feeling)
  const date = new Date(session.startedAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const fallback = `${new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${feeling.label.toLowerCase()}`
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(session.bookTitle ?? '')

  function save() {
    updateSession(session.id, { bookTitle: title.trim() || undefined })
    setEditing(false)
  }

  return (
    <section className="card book-card" aria-labelledby="book-title">
      {editing ? (
        <label className="field">
          <span>Name your book</span>
          <input
            className="input"
            autoFocus
            value={title}
            maxLength={40}
            placeholder={fallback}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </label>
      ) : (
        <h3 id="book-title">{session.bookTitle || fallback}</h3>
      )}
      <p className="small muted">{date}</p>
      <p>
        You felt {feeling.label.toLowerCase()} and started anyway.
        {session.after != null && ` Ready: ${session.before} of 5 before, ${session.after} of 5 after.`}
        {session.focusedMinutes ? ` ${session.focusedMinutes} focused minute${session.focusedMinutes === 1 ? '' : 's'}.` : ''}
      </p>
      {session.noteToFuture && <p className="small">“{session.noteToFuture}”</p>}
      <div className="row">
        {editing ? (
          <button className="btn btn--small" onClick={save}>
            Save name
          </button>
        ) : (
          <button className="btn btn--ghost btn--small" onClick={() => setEditing(true)}>
            {session.bookTitle ? 'Rename' : 'Name it'}
          </button>
        )}
        <button className="btn btn--ghost btn--small" onClick={onClose}>
          Put it back
        </button>
      </div>
    </section>
  )
}
