import { FIREFLY_COLORS, REWARDS } from '../../state/catalog'
import { updateProfile, useElysium } from '../../state/store'
import { BRAVE_STARTS_PER_STAGE, treeStage } from '../../state/stats'

/**
 * Gifts for coming back (v8). As her tree grows, new things open up for her room. She can
 * add or put away anything that is open; nothing is ever taken away.
 */
export function Decorate({ onClose }: { onClose: () => void }) {
  const { profile, sessions } = useElysium()
  const stage = treeStage(sessions)
  const placed = profile.decor ?? []
  const toggle = (id: string) => updateProfile({ decor: placed.includes(id) ? placed.filter((x) => x !== id) : [...placed, id] })
  const fireflyColor = profile.fireflyColor ?? 'gold'

  return (
    <aside className="card sheet" aria-labelledby="decorate-title">
      <header className="sheet__head">
        <h2 id="decorate-title">Decorate</h2>
        <button className="link-quiet" onClick={onClose}>
          Close
        </button>
      </header>
      <p className="small muted">
        Gifts for coming back. Each time your tree grows (a week with {BRAVE_STARTS_PER_STAGE} brave starts), something new opens up
        for your room. Nothing is ever taken away.
      </p>
      <ul className="gift-list">
        {REWARDS.map((r) => {
          const open = stage >= r.stage
          const on = placed.includes(r.id)
          return (
            <li key={r.id} className={`gift ${open ? '' : 'is-locked'}`}>
              <div className="gift__text">
                <strong>{r.name}</strong>
                <span className="small muted">{open ? r.blurb : `Opens when your tree reaches stage ${r.stage}`}</span>
              </div>
              {open && r.kind === 'decor' && (
                <button className={`chip ${on ? 'is-selected' : ''}`} aria-pressed={on} onClick={() => toggle(r.id)}>
                  {on ? 'In your room' : 'Add'}
                </button>
              )}
              {open && r.kind === 'fireflies' && (
                <div className="chips" role="radiogroup" aria-label="Firefly colour">
                  {FIREFLY_COLORS.map((c) => (
                    <button
                      key={c.id}
                      role="radio"
                      aria-checked={fireflyColor === c.id}
                      className={`chip ${fireflyColor === c.id ? 'is-selected' : ''}`}
                      onClick={() => updateProfile({ fireflyColor: c.id })}
                    >
                      <span className="gift__dot" style={{ background: c.color }} aria-hidden="true" />
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
              {!open && <span className="gift__lock small muted">Stage {r.stage}</span>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
