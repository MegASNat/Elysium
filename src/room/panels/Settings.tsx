import { useState } from 'react'
import { FIREFLY_COLORS, PALETTES, TIMER_OPTIONS, TREE_PAUSE_MESSAGE, TREES, WEATHERS } from '../../state/catalog'
import { demoSessions } from '../../state/demo'
import { clearAllData, newId, replaceSessions, updateProfile, useElysium } from '../../state/store'

/** Room settings. Only reachable outside a session (choose before or after, never during). */
export function Settings({ onClose }: { onClose: () => void }) {
  const { profile } = useElysium()
  const [examName, setExamName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const pick = (selected: boolean) => `pick ${selected ? 'is-selected' : ''}`
  const chip = (selected: boolean) => `chip ${selected ? 'is-selected' : ''}`

  return (
    <aside className="card sheet" aria-labelledby="settings-title">
      <header className="sheet__head">
        <h2 id="settings-title">Room settings</h2>
        <button className="link-quiet" onClick={onClose}>
          Close
        </button>
      </header>

      <h3>Room colour</h3>
      <div className="picks">
        {PALETTES.map((p) => (
          <button key={p.id} className={pick(profile.palette === p.id)} aria-pressed={profile.palette === p.id} onClick={() => updateProfile({ palette: p.id })}>
            <span className="pick__swatch" aria-hidden="true">
              {p.swatch.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </span>
            {p.name}
          </button>
        ))}
      </div>

      <h3>Tree</h3>
      <p className="small muted">{TREE_PAUSE_MESSAGE}</p>
      <div className="chips">
        {TREES.map((t) => (
          <button key={t.id} className={chip(profile.tree === t.id)} aria-pressed={profile.tree === t.id} onClick={() => updateProfile({ tree: t.id })}>
            {t.name}
          </button>
        ))}
      </div>

      <h3>Firefly colour</h3>
      <div className="chips">
        {FIREFLY_COLORS.map((c) => {
          const on = (profile.fireflyColor ?? 'gold') === c.id
          return (
            <button key={c.id} className={chip(on)} aria-pressed={on} onClick={() => updateProfile({ fireflyColor: c.id })}>
              <span className="gift__dot" style={{ background: c.color }} aria-hidden="true" /> {c.name}
            </button>
          )
        })}
      </div>

      <h3>Weather outside</h3>
      <div className="chips">
        {WEATHERS.map((w) => (
          <button key={w.id} className={chip(profile.weather === w.id)} aria-pressed={profile.weather === w.id} onClick={() => updateProfile({ weather: w.id })}>
            {w.name}
          </button>
        ))}
      </div>

      <h3>Usual focus time</h3>
      <p className="small muted">The timer starts on this, and you can set any time before you press Start.</p>
      <div className="chips">
        {TIMER_OPTIONS.map((m) => (
          <button key={m} className={chip(profile.timerMinutes === m)} aria-pressed={profile.timerMinutes === m} onClick={() => updateProfile({ timerMinutes: m })}>
            {m} min
          </button>
        ))}
      </div>

      <h3>Messages</h3>
      <label className="toggle">
        <input
          type="checkbox"
          checked={profile.muteEncouragement}
          onChange={(e) => updateProfile({ muteEncouragement: e.target.checked })}
        />
        Mute encouragement messages
      </label>

      <h3>Exam dates</h3>
      <p className="small muted">In the week before an exam, Elysium will gently suggest a check-in.</p>
      {profile.exams.length > 0 && (
        <ul className="book-list">
          {profile.exams.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong>
              <span className="small muted">
                {new Date(x.date + 'T00:00:00').toLocaleDateString()}{' '}
                <button className="link-quiet" onClick={() => updateProfile({ exams: profile.exams.filter((e) => e.id !== x.id) })}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="exam-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!examName.trim() || !examDate) return
          updateProfile({ exams: [...profile.exams, { id: newId(), name: examName.trim(), date: examDate }] })
          setExamName('')
          setExamDate('')
        }}
      >
        <input className="input" placeholder="Exam name" value={examName} maxLength={40} onChange={(e) => setExamName(e.target.value)} />
        <input className="input" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} aria-label="Exam date" />
        <button className="btn btn--ghost" type="submit">
          Add
        </button>
      </form>

      <h3>Your data</h3>
      <p className="small muted">Private by default: everything is saved only in this browser. Your account lives on this device only, and nothing is sent anywhere.</p>
      <div className="row row--quiet">
        <button className="link-quiet" onClick={() => replaceSessions(demoSessions())}>
          Load sample data (demo)
        </button>
        {confirmClear ? (
          <button className="link-quiet link-quiet--danger" onClick={() => clearAllData()}>
            Yes, erase everything
          </button>
        ) : (
          <button className="link-quiet" onClick={() => setConfirmClear(true)}>
            Clear all my data
          </button>
        )}
      </div>
    </aside>
  )
}
