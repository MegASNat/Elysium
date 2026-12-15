import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useState } from 'react'
import { SkyScene } from './sky/SkyScene'
import { Account, isUnlocked } from './auth/Account'
import { CheckIn, type CheckInResult } from './checkin/CheckIn'
import { HouseScreen } from './house/HouseScreen'
import { Setup } from './setup/Setup'
import { DEMO } from './state/flags'
import { demoSessions } from './state/demo'
import { addSession, getState, newId, replaceSessions, updateProfile, useElysium } from './state/store'

// The 3D room pulls in more code, so it loads only when someone enters it.
const RoomScreen = lazy(() => import('./room/RoomScreen'))

// ?demo fills an empty journal with about three weeks of sample sessions.
if (DEMO && getState().sessions.length === 0) replaceSessions(demoSessions())

/**
 * App flow (see docs/PRD.md, "Version 3: the Cabin"):
 *   sign up (first visit) or sign in → setup (first visit: room colour, tree)
 *   → check-in (blue sky) → "I'll start anyway" → house (pink sky; tap it, pick a house)
 *   → room (whole cabin first, then the desk) → after-session panel → free room.
 */
type View = 'account' | 'setup' | 'checkin' | 'house' | 'room'

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
}

export default function App() {
  const { profile } = useElysium()
  const first: View = !profile.username || !isUnlocked() ? 'account' : profile.setupDone ? 'checkin' : 'setup'
  const [view, setView] = useState<View>(first)
  const [sessionId, setSessionId] = useState<string | undefined>()
  // Coming back from a room to pick another house: the house is already open.
  const [returning, setReturning] = useState(false)
  // If her data is erased while signed out, go back to sign-up.
  const shown: View = !profile.username ? 'account' : view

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
    setReturning(false)
    setView('house')
  }

  return (
    <>
      {/* The sky is hidden inside the room so only one 3D scene renders at a time. */}
      {shown !== 'room' && <SkyScene variant={shown === 'house' ? 'pink' : 'blue'} />}
      <AnimatePresence mode="wait">
        {shown === 'account' && (
          <motion.main key="account" className="stage" {...fade}>
            <Account onDone={() => setView(getState().profile.setupDone ? 'checkin' : 'setup')} />
          </motion.main>
        )}
        {shown === 'setup' && (
          <motion.main key="setup" className="stage" {...fade}>
            <Setup onDone={() => setView('checkin')} />
          </motion.main>
        )}
        {shown === 'checkin' && (
          <motion.main key="checkin" className="stage" {...fade}>
            <CheckIn onStart={start} />
          </motion.main>
        )}
        {shown === 'house' && (
          <motion.main key="house" className="stage" {...fade}>
            <HouseScreen
              startOpen={returning}
              onEnter={(style) => {
                updateProfile({ style })
                setView('room')
              }}
            />
          </motion.main>
        )}
        {shown === 'room' && (
          <motion.div key={`room-${sessionId ?? 'free'}`} {...fade}>
            <Suspense fallback={<p className="stage">Opening the door…</p>}>
              <RoomScreen
                sessionId={sessionId}
                onCheckIn={() => setView('checkin')}
                onChangeHouse={() => {
                  setReturning(true)
                  setView('house')
                }}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
