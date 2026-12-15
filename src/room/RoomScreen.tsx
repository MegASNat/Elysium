import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { feelingById } from '../checkin/feelings'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSessionTimer } from '../session/useSessionTimer'
import { ANXIOUS_FIRST_BLOCK, REWARDS } from '../state/catalog'
import { updateProfile, useElysium } from '../state/store'
import { braveCount, treeStage } from '../state/stats'
import { AfterPanel } from './panels/AfterPanel'
import { Decorate } from './panels/Decorate'
import { Journal } from './panels/Journal'
import { BookCard } from './panels/BookCard'
import { TreeCard } from './panels/TreeCard'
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
type Panel = 'journal' | 'settings' | 'decorate' | null

type Props = {
  sessionId?: string
  initialPanel?: Panel
  onCheckIn: () => void
  /** Back to the house list, to pick another house (v8). */
  onChangeHouse: () => void
}

const sheet = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 12 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
}

/** Settings, always one tap away in the top-right corner. */
function GearButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button className={`room-ui__btn room-ui__gear ${open ? 'is-selected' : ''}`} onClick={onClick} aria-label="Settings" aria-pressed={open} title="Settings">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
        <circle cx="12" cy="12" r="6.4" />
      </svg>
    </button>
  )
}

export function RoomScreen({ sessionId, initialPanel = null, onCheckIn, onChangeHouse }: Props) {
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
  const [treeOpen, setTreeOpen] = useState(false)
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
  // Gifts for coming back: a small dot on Decorate when her tree opened something new.
  const treeNow = treeStage(sessions)
  const newGift = REWARDS.some((r) => r.stage <= treeNow && r.stage > (profile.seenGiftStage ?? 0))
  function togglePanel(p: Exclude<Panel, null>) {
    if (p === 'decorate' && newGift) updateProfile({ seenGiftStage: treeNow })
    setPanel(panel === p ? null : p)
  }


  function finish() {
    setFinalMinutes(timer.focusedMinutes)
    setStage('after')
  }

  const inSession = stage === 'focus'
  const breakTime = inSession && timer.phase === 'break'

  return (
    <div className={`room-screen ${inSession ? 'is-focus' : ''}`}>
      <Room
        // The camera stays at the desk while she rates the session; it steps back only once it's saved.
        mode={stage === 'free' ? 'free' : 'focus'}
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
          setTreeOpen(false)
        }}
        onTree={() => {
          setTreeOpen(true)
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
            <button
              className={`room-ui__btn decorate-btn ${newGift ? 'has-gift' : ''} ${panel === 'decorate' ? 'is-selected' : ''}`}
              onClick={() => togglePanel('decorate')}
            >
              <svg className="decorate-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" />
                <circle cx="19" cy="4.5" r="1.4" />
                <circle cx="5" cy="19" r="1.1" />
              </svg>
              Decorate
              {newGift && <span className="decorate-btn__new">New gift</span>}
            </button>
            <button className="room-ui__btn" onClick={onChangeHouse}>
              Change house
            </button>
            <GearButton open={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')} />
          </div>
        </div>
      )}

      {/* Focus: Back to my desk, the live countdown (pause / finish), the break line, and "keep going?" */}
      {inSession && (
        <div className="room-ui room-ui--end">
          <div className="session-side">
            <div className="session-side__top">
              <GearButton open={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')} />
              <button className="room-ui__btn" onClick={shelf ? closeShelf : () => setRecenter((n) => n + 1)}>
                Back to my desk
              </button>
              {/* Only before the timer starts, so a running block is never lost. */}
              {timer.phase === 'ready' && !shelf && (
                <button className="room-ui__btn" onClick={onChangeHouse}>
                  Change house
                </button>
              )}
            </div>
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
        {treeOpen && !shelf && (
          <motion.div key="tree" {...sheet} className="book-card-wrap">
            <TreeCard onClose={() => setTreeOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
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
        {panel && (stage === 'free' || (inSession && panel === 'settings')) && (
          <motion.div key={panel} className={`sheet-wrap ${inSession ? 'sheet-wrap--left' : 'sheet-wrap--side'}`} {...sheet}>
            {panel === 'journal' ? (
              <Journal onClose={() => setPanel(null)} />
            ) : panel === 'decorate' ? (
              <Decorate onClose={() => setPanel(null)} />
            ) : (
              <Settings onClose={() => setPanel(null)} />
            )}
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
