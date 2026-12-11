import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useCallback, useState } from 'react'
import { SkyScene } from './sky/SkyScene'
import { CheckIn, type CheckInResult } from './checkin/CheckIn'
import { HouseDoorway } from './house/HouseScreen'
import { Setup } from './setup/Setup'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { DEMO } from './state/flags'
import { demoSessions } from './state/demo'
import { addSession, getState, newId, replaceSessions, useElysium } from './state/store'

// The 3D room pulls in more code, so it loads only when someone enters it.
const RoomScreen = lazy(() => import('./room/RoomScreen'))

// ?demo fills an empty journal with about three weeks of sample sessions.
if (DEMO && getState().sessions.length === 0) replaceSessions(demoSessions())

/**
 * App flow (see docs/PRD.md, "Version 2: the brave-start loop"):
 *   first visit: setup (room colour, tree, companion)
 *   then: check-in (blue sky) → "I'll start anyway" → house doorway (pink sky) → focus room
 *   → after-session panel → free room (journal, settings, next check-in).
 */
type View = 'setup' | 'checkin' | 'door' | 'room'

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
}

export default function App() {
  const { profile } = useElysium()
  const reduced = usePrefersReducedMotion()
  const [view, setView] = useState<View>(profile.setupDone ? 'checkin' : 'setup')
  const [sessionId, setSessionId] = useState<string | undefined>()
  const [panel, setPanel] = useState<'journal' | null>(null)

  function start(r: CheckInResult) {
    const id = newId()
    addSession({
      id,
      startedAt: new Date().toISOString(),
      feeling: r.feeling.id,
      before: r.before,
      promptId: r.promptId,
      answer: r.answer,
      brave: r.feeling.brave,
    })
    setSessionId(id)
    setPanel(null)
    setView('door')
  }

  const enterRoom = useCallback(() => setView('room'), [])

  return (
    <>
      {/* The sky is hidden inside the room so only one 3D scene renders at a time. */}
      {view !== 'room' && <SkyScene variant={view === 'door' ? 'pink' : 'blue'} />}
      <AnimatePresence mode="wait">
        {view === 'setup' && (
          <motion.main key="setup" className="stage" {...fade}>
            <Setup onDone={() => setView('checkin')} />
          </motion.main>
        )}
        {view === 'checkin' && (
          <motion.main key="checkin" className="stage" {...fade}>
            <CheckIn
              onStart={start}
              onVisitRoom={() => {
                setSessionId(undefined)
                setPanel(null)
                setView('room')
              }}
              onJournal={() => {
                setSessionId(undefined)
                setPanel('journal')
                setView('room')
              }}
            />
          </motion.main>
        )}
        {view === 'door' && (
          <motion.main key="door" className="stage" {...fade}>
            <HouseDoorway onEnter={enterRoom} reduced={reduced} />
          </motion.main>
        )}
        {view === 'room' && (
          <motion.div key={`room-${sessionId ?? 'free'}`} {...fade}>
            <Suspense fallback={<p className="stage">Opening the door…</p>}>
              <RoomScreen sessionId={sessionId} initialPanel={panel} onCheckIn={() => setView('checkin')} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
