import { feelingById } from '../../checkin/feelings'
import { useElysium } from '../../state/store'
import { braveCount, braveStartsThisWeek, BRAVE_STARTS_PER_STAGE, payoff, pastNotes, treeStage, TREE_STAGES } from '../../state/stats'

/** Her proof: brave starts, the tree, the before/after payoff, and her books and notes. */
export function Journal({ onClose }: { onClose: () => void }) {
  const { sessions } = useElysium()
  const brave = braveCount(sessions)
  const week = braveStartsThisWeek(sessions)
  const stage = treeStage(sessions)
  const p = payoff(sessions)
  const notes = pastNotes(sessions).slice(0, 3)
  const books = sessions.filter((s) => s.brave && s.endedAt).slice().reverse()
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  return (
    <aside className="card sheet" aria-labelledby="journal-title">
      <header className="sheet__head">
        <h2 id="journal-title">My journal</h2>
        <button className="link-quiet" onClick={onClose}>
          Close
        </button>
      </header>

      <div className="stats">
        <div className="stat">
          <strong>{brave}</strong>
          <span>brave starts</span>
        </div>
        <div className="stat">
          <strong>{week}</strong>
          <span>this week</span>
        </div>
        <div className="stat">
          <strong>
            {stage}/{TREE_STAGES}
          </strong>
          <span>tree stage</span>
        </div>
      </div>

      <p className="notice">
        {p.rated > 0
          ? `On days you started anyway after a hard check-in, you felt better afterward ${p.better} out of ${p.rated} times (from ${p.avgBefore.toFixed(1)} to ${p.avgAfter.toFixed(1)} on average).`
          : 'After a few brave starts, this is where you’ll see how much better starting made you feel.'}
      </p>
      <p className="small muted">
        Your tree grows one stage for each week with {BRAVE_STARTS_PER_STAGE} or more brave starts.
        {week < BRAVE_STARTS_PER_STAGE ? ` ${BRAVE_STARTS_PER_STAGE - week} more this week to grow it.` : ' It grew this week.'} It never
        wilts.
      </p>

      {notes.length > 0 && (
        <>
          <h3>Notes from past you</h3>
          {notes.map((n) => (
            <blockquote key={n.at} className="past-note">
              <span className="past-note__label">{fmt(n.at)}</span>
              {n.text}
            </blockquote>
          ))}
        </>
      )}

      <h3>My books</h3>
      {books.length === 0 ? (
        <p className="muted">Your shelf is waiting. A book appears each time you start on a hard day.</p>
      ) : (
        <ul className="book-list">
          {books.map((s) => (
            <li key={s.id}>
              <strong>{s.bookTitle || `${fmt(s.startedAt)} · ${feelingById(s.feeling).label.toLowerCase()}`}</strong>
              <span className="small muted">
                {fmt(s.startedAt)} · felt {feelingById(s.feeling).label.toLowerCase()} · {s.before} → {s.after ?? '–'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted">Private: everything stays in this browser. Nothing is sent anywhere.</p>
    </aside>
  )
}
