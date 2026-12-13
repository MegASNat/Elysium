import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { feelingById } from '../checkin/feelings'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSessionTimer } from '../session/useSessionTimer'
import { ANXIOUS_FIRST_BLOCK } from '../state/catalog'
import { useElysium } from '../state/store'
import { braveCount } from '../state/stats'
import { AfterPanel } from './panels/AfterPanel'
import { Journal } from './panels/Journal'
import { Settings } from './panels/Settings'
import Room from './Room'

/**
 * The room has three moments:
 *  - focus: camera locked on desk + window; only the clock can be tapped (pause, finish).
 *  - after: re-rate, name the book, note to future you.
 *  - free: look around; open the journal or settings; start a new check-in.
 */
type Stage = 'focus' | 'after' | 'free'
type Panel = 'journal' | 'settings' | null

type Props = {
  sessionId?: string
  initialPanel?: Panel
  onCheckIn: () => void
}

const sheet = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 12 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
}

/** mm:ss from milliseconds (rounded up, so 0:00 shows only when time is up). */
const fmt = (ms: number) => {
  const t = Math.ceil(ms / 1000)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

export function RoomScreen({ sessionId, initialPanel = null, onCheckIn }: Props) {
  const { profile, sessions } = useElysium()
  const reduced = usePrefersReducedMotion()
  const session = sessions.find((s) => s.id === sessionId)
  const [stage, setStage] = useState<Stage>(session && !session.endedAt ? 'focus' : 'free')
  const [panel, setPanel] = useState<Panel>(initialPanel)
  const [fresh, setFresh] = useState<string | undefined>()
  const [toast, setToast] = useState<string | null>(null)
  const [finalMinutes, setFinalMinutes] = useState(0)
  const [recenter, setRecenter] = useState(0)
  const [lampOn, setLampOn] = useState(true)
  const toggleLamp = () => setLampOn((v) => !v)

  const feeling = session ? feelingById(session.feeling) : null
  const firstBlock = feeling?.shortBlock ? Math.min(ANXIOUS_FIRST_BLOCK, profile.timerMinutes) : profile.timerMinutes
  const timer = useSessionTimer(stage === 'focus', firstBlock, profile.timerMinutes)


  function finish() {
    setFinalMinutes(timer.focusedMinutes)
    setStage('after')
  }

  const inSession = stage === 'focus'
  const breakTime = inSession && timer.phase === 'break'

  return (
    <div className={`room-screen ${inSession ? 'is-focus' : ''}`}>
      <Room
        mode={inSession ? 'focus' : 'free'}
        clock={timer.clock}
        onClock={timer.togglePause}
        breakTime={breakTime}
        hideSessionId={stage !== 'free' ? sessionId : undefined}
        freshId={fresh}
        recenter={recenter}
        lampOn={lampOn}
        onLamp={toggleLamp}
      />

      {/* Free look: the only place for choices. */}
      {stage === 'free' && (
        <div className="room-ui">
          <button className="room-ui__btn room-ui__btn--primary" onClick={onCheckIn}>
            Check in
          </button>
          <div className="room-ui__styles">
            <button className={`room-ui__btn ${panel === 'journal' ? 'is-selected' : ''}`} onClick={() => setPanel(panel === 'journal' ? null : 'journal')}>
              Journal
            </button>
            <button className={`room-ui__btn ${panel === 'settings' ? 'is-selected' : ''}`} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}>
              Settings
            </button>
          </div>
        </div>
      )}

      {/* Focus: Back to my desk, the live countdown (pause / finish), the break line, and "keep going?" */}
      {inSession && (
        <div className="room-ui room-ui--end">
          <div className="session-side">
            <button className="room-ui__btn" onClick={() => setRecenter((n) => n + 1)}>
              Back to my desk
            </button>
            <section className={`card timer ${timer.paused ? 'is-paused' : ''} ${timer.phase !== 'focus' ? 'is-break' : ''}`} aria-label="Session timer">
              <p className="timer__label">{timer.paused ? 'Paused' : timer.phase === 'focus' ? 'Focus' : timer.phase === 'break' ? 'Break' : 'Break over'}</p>
              <p className="timer__time" role="timer" aria-live="off">
                {fmt(timer.msLeft)}
              </p>
              <div className="timer__actions">
                <button className="btn btn--ghost btn--small" onClick={timer.togglePause} disabled={timer.phase === 'between'}>
                  {timer.paused ? 'Resume' : 'Pause'}
                </button>
                <button className="btn btn--small" onClick={finish}>
                  Finish
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
      {inSession && timer.phase === 'focus' && (
        <p className="room-hint room-hint--fade">Drag to look around · scroll to zoom</p>
      )}
      <AnimatePresence>
        {inSession && timer.phase === 'between' && (
          <motion.div key="between" className="card clock-menu" role="dialog" aria-label="Break is over" {...sheet}>
            <p>Break’s over. How about another round?</p>
            <div className="row">
              <button className="btn" onClick={timer.keepGoing}>
                Keep going ({profile.timerMinutes} min)
              </button>
              <button className="btn btn--ghost" onClick={finish}>
                Finish for now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {breakTime && !profile.muteEncouragement && (
        <p key={timer.breaks} className={`break-line ${reduced ? '' : 'break-line--animate'}`} role="status">
          Time for a short break. Stand up, stretch, sip some water.
        </p>
      )}

      {/* After the session */}
      <AnimatePresence>
        {stage === 'after' && session && (
          <motion.div key="after" className="sheet-wrap" {...sheet}>
            <AfterPanel
              session={session}
              focusedMinutes={finalMinutes}
              onSaved={() => {
                setStage('free')
                if (session.brave) {
                  setFresh(session.id)
                  setToast(`A new book on your shelf. ${braveCount(sessions)} brave starts and counting.`)
                } else setToast('Session saved. See you next time.')
              }}
            />
          </motion.div>
        )}
        {stage === 'free' && panel && (
          <motion.div key={panel} className="sheet-wrap sheet-wrap--side" {...sheet}>
            {panel === 'journal' ? <Journal onClose={() => setPanel(null)} /> : <Settings onClose={() => setPanel(null)} />}
          </motion.div>
        )}
      </AnimatePresence>

      {stage === 'free' && !panel && (
        <p className={`room-hint ${toast ? 'room-hint--toast' : ''}`} role="status" onAnimationEnd={() => setToast(null)}>
          {toast ?? 'Drag to look around · scroll to zoom · tap the lamp'}
        </p>
      )}
    </div>
  )
}

export default RoomScreen
