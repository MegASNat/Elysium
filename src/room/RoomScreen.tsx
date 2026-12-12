import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { startAmbient, stopAmbient } from '../audio/ambient'
import { feelingById } from '../checkin/feelings'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSessionTimer } from '../session/useSessionTimer'
import { ANXIOUS_FIRST_BLOCK } from '../state/catalog'
import { updateProfile, useElysium } from '../state/store'
import { braveCount } from '../state/stats'
import { AfterPanel } from './panels/AfterPanel'
import { Journal } from './panels/Journal'
import { Settings } from './panels/Settings'
import Room from './Room'

/**
 * The room has three moments:
 *  - focus: camera locked on desk + window; only the clock can be tapped (pause, music, finish).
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

export function RoomScreen({ sessionId, initialPanel = null, onCheckIn }: Props) {
  const { profile, sessions } = useElysium()
  const reduced = usePrefersReducedMotion()
  const session = sessions.find((s) => s.id === sessionId)
  const [stage, setStage] = useState<Stage>(session && !session.endedAt ? 'focus' : 'free')
  const [panel, setPanel] = useState<Panel>(initialPanel)
  const [menu, setMenu] = useState(false)
  const [fresh, setFresh] = useState<string | undefined>()
  const [toast, setToast] = useState<string | null>(null)
  const [finalMinutes, setFinalMinutes] = useState(0)
  const [recenter, setRecenter] = useState(0)

  const feeling = session ? feelingById(session.feeling) : null
  const firstBlock = feeling?.shortBlock ? Math.min(ANXIOUS_FIRST_BLOCK, profile.timerMinutes) : profile.timerMinutes
  const timer = useSessionTimer(stage === 'focus', firstBlock, profile.timerMinutes)

  // Calm music in the room, if she wants it.
  useEffect(() => {
    if (profile.music) startAmbient(profile.weather)
    else stopAmbient()
  }, [profile.music, profile.weather])
  useEffect(() => () => stopAmbient(), [])

  function finish() {
    setMenu(false)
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
        onClock={() => setMenu((m) => !m)}
        breakTime={breakTime}
        hideSessionId={stage !== 'free' ? sessionId : undefined}
        freshId={fresh}
        recenter={recenter}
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
            <button
              className="room-ui__btn"
              aria-pressed={profile.music}
              aria-label={profile.music ? 'Mute music' : 'Play music'}
              onClick={() => updateProfile({ music: !profile.music })}
            >
              {profile.music ? '♪ On' : '♪ Off'}
            </button>
          </div>
        </div>
      )}

      {/* Focus: a quiet hint, the clock menu, the break line, and "keep going?" */}
      {inSession && (
        <div className="room-ui room-ui--end">
          <button className="room-ui__btn" onClick={() => setRecenter((n) => n + 1)}>
            Back to my desk
          </button>
        </div>
      )}
      {inSession && !menu && timer.phase === 'focus' && (
        <p className="room-hint room-hint--fade">Drag to look around · scroll to zoom · tap the clock to pause or finish</p>
      )}
      <AnimatePresence>
        {inSession && menu && (
          <motion.div key="menu" className="card clock-menu" role="dialog" aria-label="Session" {...sheet}>
            <p className="small muted">
              {timer.paused ? 'Paused' : timer.phase === 'break' ? 'On a break' : 'Focusing'} · {timer.clock.minutesLeft} min left
            </p>
            <div className="row">
              <button className="btn btn--ghost" onClick={timer.togglePause}>
                {timer.paused ? 'Resume' : 'Pause'}
              </button>
              <button className="btn btn--ghost" onClick={() => updateProfile({ music: !profile.music })}>
                Music {profile.music ? 'off' : 'on'}
              </button>
              <button className="btn" onClick={finish}>
                Finish session
              </button>
            </div>
          </motion.div>
        )}
        {inSession && timer.phase === 'between' && !menu && (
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
