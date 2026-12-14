import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { feelingById } from '../checkin/feelings'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSessionTimer } from '../session/useSessionTimer'
import { ANXIOUS_FIRST_BLOCK } from '../state/catalog'
import { updateProfile, useElysium } from '../state/store'
import { braveCount } from '../state/stats'
import { AfterPanel } from './panels/AfterPanel'
import { Journal } from './panels/Journal'
import { BookCard } from './panels/BookCard'
import { Settings } from './panels/Settings'
import { TimerCard } from './panels/TimerCard'
import Room from './Room'

/**
 * The room has three moments:
 *  - focus: desk view; she sets her time and presses Start, then pause / finish. Free look anytime.
 *  Any time, tapping the bookshelf brings it to the middle of the screen to pick a book.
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
  const [fresh, setFresh] = useState<string | undefined>()
  const [toast, setToast] = useState<string | null>(null)
  const [finalMinutes, setFinalMinutes] = useState(0)
  const [recenter, setRecenter] = useState(0)
  const [lampOn, setLampOn] = useState(true)
  const toggleLamp = () => setLampOn((v) => !v)
  const [shelf, setShelf] = useState(false)
  const [bookId, setBookId] = useState<string | null>(null)
  const closeShelf = () => {
    setShelf(false)
    setBookId(null)
    setRecenter((n) => n + 1)
  }

  const feeling = session ? feelingById(session.feeling) : null
  const firstBlock = feeling?.shortBlock ? Math.min(ANXIOUS_FIRST_BLOCK, profile.timerMinutes) : profile.timerMinutes
  const timer = useSessionTimer(stage === 'focus')
  const suggested = timer.blocks === 0 ? firstBlock : profile.timerMinutes
  function startBlock(minutes: number) {
    if (minutes !== suggested || !feeling?.shortBlock || timer.blocks > 0) updateProfile({ timerMinutes: minutes })
    timer.start(minutes)
  }
  const book = bookId ? sessions.find((s) => s.id === bookId) : undefined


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
        onClock={timer.phase === 'ready' ? () => startBlock(suggested) : timer.togglePause}
        breakTime={breakTime}
        hideSessionId={stage !== 'free' ? sessionId : undefined}
        freshId={fresh}
        recenter={recenter}
        lampOn={lampOn}
        onLamp={toggleLamp}
        shelfView={shelf}
        onShelf={() => {
          setShelf(true)
          setPanel(null)
        }}
        selectedBookId={bookId}
        onBook={setBookId}
      />

      {/* Free look: the only place for choices. */}
      {stage === 'free' && !shelf && (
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
            <button className="room-ui__btn" onClick={shelf ? closeShelf : () => setRecenter((n) => n + 1)}>
              Back to my desk
            </button>
            <TimerCard
              key={timer.blocks}
              timer={timer}
              suggested={suggested}
              hint={timer.blocks === 0 && feeling?.shortBlock ? 'Starting small helps. You can always keep going.' : undefined}
              onStart={startBlock}
              onFinish={finish}
            />
          </div>
        </div>
      )}
      {inSession && !shelf && (timer.phase === 'focus' || timer.phase === 'ready') && (
        <p className="room-hint room-hint--fade">Drag to look around · scroll to zoom · tap the bookshelf</p>
      )}
      {shelf && stage === 'free' && (
        <div className="room-ui room-ui--end">
          <button className="room-ui__btn" onClick={closeShelf}>
            Back to my room
          </button>
        </div>
      )}
      {shelf && !book && <p className="room-hint shelf-hint">Tap a book to open it</p>}
      <AnimatePresence>
        {shelf && book && (
          <motion.div key={book.id} {...sheet} className="book-card-wrap">
            <BookCard session={book} onClose={() => setBookId(null)} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {inSession && timer.phase === 'between' && (
          <motion.div key="between" className="card clock-menu" role="dialog" aria-label="Break is over" {...sheet}>
            <p>Break’s over. How about another round?</p>
            <div className="row">
              <button className="btn" onClick={timer.keepGoing}>
                Keep going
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

      {stage === 'free' && !panel && !shelf && (
        <p className={`room-hint ${toast ? 'room-hint--toast' : ''}`} role="status" onAnimationEnd={() => setToast(null)}>
          {toast ?? 'Drag to look around · scroll to zoom · tap the lamp or the bookshelf'}
        </p>
      )}
    </div>
  )
}

export default RoomScreen
