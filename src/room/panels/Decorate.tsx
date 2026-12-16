import { REWARDS } from '../../state/catalog'
import { updateProfile, useElysium } from '../../state/store'
import { returnDaysThisWeek, returnWeeks, RETURN_DAYS_PER_WEEK } from '../../state/stats'

/**
 * Gifts for coming back (v9). Every week she comes back on 3 or more days, the next gift in the
 * library opens. She can add or put away anything open; nothing is ever taken away.
 */
export function Decorate({ onClose }: { onClose: () => void }) {
  const { profile, sessions } = useElysium()
  const opened = returnWeeks(sessions)
  const days = Math.min(RETURN_DAYS_PER_WEEK, returnDaysThisWeek(sessions))
  const placed = profile.decor ?? []
  const toggle = (id: string) => updateProfile({ decor: placed.includes(id) ? placed.filter((x) => x !== id) : [...placed, id] })

  return (
    <aside className="card sheet" aria-labelledby="decorate-title">
      <header className="sheet__head">
        <h2 id="decorate-title">Decorate</h2>
        <button className="link-quiet" onClick={onClose}>
          Close
        </button>
      </header>
      <p className="small muted">
        Come back {RETURN_DAYS_PER_WEEK} days a week and a new gift opens for your room. The more you come back, the more
        your room fills up. Nothing is ever taken away.
      </p>
      <div className="return-count" aria-label={`${days} of ${RETURN_DAYS_PER_WEEK} days this week`}>
        <span className="small">This week</span>
        <span className="return-count__dots" aria-hidden="true">
          {Array.from({ length: RETURN_DAYS_PER_WEEK }, (_, i) => (
            <span key={i} className={`return-count__dot ${i < days ? 'is-on' : ''}`} />
          ))}
        </span>
        <strong className="small">
          {days} of {RETURN_DAYS_PER_WEEK} days
        </strong>
      </div>
      <ul className="gift-list">
        {REWARDS.map((r, i) => {
          const open = i < opened
          const on = placed.includes(r.id)
          return (
            <li key={r.id} className={`gift ${open ? '' : 'is-locked'}`}>
              <div className="gift__text">
                <strong>{r.name}</strong>
                <span className="small muted">{open ? r.blurb : i === opened ? `Unlocks when you come back ${RETURN_DAYS_PER_WEEK} days ${days >= RETURN_DAYS_PER_WEEK ? 'next' : 'this'} week` : 'Unlocks as you keep coming back'}</span>
              </div>
              {open ? (
                <button className={`chip ${on ? 'is-selected' : ''}`} aria-pressed={on} onClick={() => toggle(r.id)}>
                  {on ? 'In your room' : 'Add'}
                </button>
              ) : (
                <span className="gift__lock small muted">Locked</span>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
