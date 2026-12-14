import { useState } from 'react'
import { MAX_BLOCK, MIN_BLOCK, type useSessionTimer } from '../../session/useSessionTimer'

type Timer = ReturnType<typeof useSessionTimer>

/** mm:ss from milliseconds (rounded up, so 0:00 shows only when time is up). */
const fmt = (ms: number) => {
  const t = Math.ceil(ms / 1000)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

const PRESETS = [10, 25, 45, 60]

/**
 * The session timer under "Back to my desk". Before a block she sets any length she likes
 * (presets, − / +, or type it) and presses Start; nothing runs until then. While it runs:
 * Pause/Resume, Cancel (back to setting the time, still in the room) and Finish. During a break she
 * can skip the rest of it.
 */
export function TimerCard({
  timer,
  suggested,
  hint,
  onStart,
  onFinish,
}: {
  timer: Timer
  /** Minutes to show first (10 after an anxious or overwhelmed check-in, else her usual). */
  suggested: number
  hint?: string
  onStart: (minutes: number) => void
  onFinish: () => void
}) {
  const [minutes, setMinutes] = useState(suggested)
  const [text, setText] = useState(String(suggested))
  const set = (m: number) => {
    const v = Math.min(MAX_BLOCK, Math.max(MIN_BLOCK, Math.round(m)))
    setMinutes(v)
    setText(String(v))
  }
  const step = (dir: 1 | -1) => set(minutes + dir * (minutes < 10 || (dir < 0 && minutes <= 10) ? 1 : 5))

  if (timer.phase === 'ready') {
    return (
      <section className="card timer timer--set" aria-label="Set your focus time">
        <p className="timer__label">{timer.blocks ? 'Next round' : 'Set your time'}</p>
        <div className="timer__set">
          <button className="timer__step" onClick={() => step(-1)} aria-label="Less time" disabled={minutes <= MIN_BLOCK}>
            −
          </button>
          <label className="timer__input">
            <input
              className="timer__time"
              inputMode="numeric"
              aria-label="Focus minutes"
              value={text}
              onChange={(e) => {
                const t = e.target.value.replace(/\D/g, '').slice(0, 3)
                setText(t)
                if (t) setMinutes(Math.min(MAX_BLOCK, Math.max(MIN_BLOCK, Number(t))))
              }}
              onBlur={() => set(minutes)}
              onKeyDown={(e) => e.key === 'Enter' && onStart(minutes)}
            />
            <span className="timer__unit">min</span>
          </label>
          <button className="timer__step" onClick={() => step(1)} aria-label="More time" disabled={minutes >= MAX_BLOCK}>
            +
          </button>
        </div>
        <div className="timer__presets" role="group" aria-label="Quick picks">
          {PRESETS.map((m) => (
            <button key={m} className={`chip chip--small ${m === minutes ? 'is-selected' : ''}`} aria-pressed={m === minutes} onClick={() => set(m)}>
              {m}
            </button>
          ))}
        </div>
        {hint && <p className="timer__hint">{hint}</p>}
        <div className="timer__actions">
          <button className="btn btn--small" onClick={() => onStart(minutes)}>
            Start
          </button>
          {timer.blocks > 0 && (
            <button className="btn btn--ghost btn--small" onClick={onFinish}>
              Finish
            </button>
          )}
        </div>
      </section>
    )
  }

  const onBreak = timer.phase === 'break'
  return (
    <section className={`card timer ${timer.paused ? 'is-paused' : ''} ${onBreak || timer.phase === 'between' ? 'is-break' : ''}`} aria-label="Session timer">
      <p className="timer__label">{timer.paused ? 'Paused' : timer.phase === 'focus' ? 'Focus' : onBreak ? 'Break' : 'Break over'}</p>
      <p className="timer__time" role="timer" aria-live="off">
        {fmt(timer.msLeft)}
      </p>
      <div className="timer__actions">
        {onBreak ? (
          <button className="btn btn--ghost btn--small" onClick={timer.endBreak}>
            Skip break
          </button>
        ) : (
          <button className="btn btn--ghost btn--small" onClick={timer.togglePause} disabled={timer.phase === 'between'}>
            {timer.paused ? 'Resume' : 'Pause'}
          </button>
        )}
        {timer.phase === 'focus' && (
          <button className="btn btn--ghost btn--small" onClick={timer.cancel} title="Stop this timer and set a different time">
            Cancel
          </button>
        )}
        <button className="btn btn--small" onClick={onFinish}>
          Finish
        </button>
      </div>
    </section>
  )
}
