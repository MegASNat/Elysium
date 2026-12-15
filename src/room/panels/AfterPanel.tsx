import { useState } from 'react'
import { ReadinessScale } from '../../checkin/ReadinessScale'
import { feelingById } from '../../checkin/feelings'
import { updateSession } from '../../state/store'
import type { Session } from '../../state/types'

/**
 * After the session: re-rate on the same 1–5 scale, name the book (brave starts only),
 * and leave an optional note for a future hard day. Nothing here is required but the rating.
 */
export function AfterPanel({ session, focusedMinutes, onSaved }: { session: Session; focusedMinutes: number; onSaved: () => void }) {
  const [after, setAfter] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [nudge, setNudge] = useState(false)
  const feeling = feelingById(session.feeling)
  const date = new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  function save() {
    if (after == null) {
      setNudge(true)
      return
    }
    updateSession(session.id, {
      after,
      focusedMinutes,
      bookTitle: session.brave ? title.trim() || undefined : undefined,
      noteToFuture: note.trim() || undefined,
      endedAt: new Date().toISOString(),
    })
    onSaved()
  }

  return (
    <section className="card sheet sheet--center" aria-labelledby="after-title">
      <h2 id="after-title">You did it.</h2>
      <p className="muted">
        {session.brave
          ? `You started while feeling ${feeling.label.toLowerCase()}. That was brave.`
          : 'Nice, steady work.'}{' '}
        {focusedMinutes > 0 && `${focusedMinutes} focused minute${focusedMinutes === 1 ? '' : 's'}.`}
      </p>
      <ReadinessScale value={after} onChange={setAfter} label="How ready do you feel now?" />
      <p className="small muted">Before, you said {session.before} of 5.</p>
      {session.brave && (
        <label className="field">
          <span>Name your book</span>
          <input
            className="input"
            value={title}
            maxLength={40}
            placeholder={`${date} · ${feeling.label.toLowerCase()}`}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      )}
      <label className="field">
        <span>A note to future you (optional)</span>
        <textarea
          className="input"
          rows={2}
          maxLength={200}
          value={note}
          placeholder="Next time you feel like this, remember…"
          onChange={(e) => setNote(e.target.value)}
        />
        <span className="small muted">You’ll see it on a hard day.</span>
      </label>
      {nudge && after == null && (
        <p className="small after-nudge" role="alert">
          Pick how ready you feel now (1 to 5) first.
        </p>
      )}
      <button className={`btn ${session.brave ? 'btn--brave' : ''}`} aria-disabled={after == null} onClick={save}>
        {session.brave ? 'Put my book on the shelf' : 'Done'}
      </button>
    </section>
  )
}
