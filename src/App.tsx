import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useState } from 'react'
import { SkyScene } from './sky/SkyScene'
import { CheckIn } from './checkin/CheckIn'
import { HouseScreen } from './house/HouseScreen'
import { loadRoomStyle, type RoomStyleId } from './house/rooms'

// The 3D room pulls in more code, so it loads only when someone enters it.
const RoomScreen = lazy(() => import('./room/RoomScreen'))

/**
 * App flow: check-in (blue sky) → house (pink sky) → 3D room.
 * See docs/PRD.md for the why.
 */
type View = 'checkin' | 'house' | 'room'

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const },
}

export default function App() {
  const [view, setView] = useState<View>('checkin')
  const [style, setStyle] = useState<RoomStyleId>(loadRoomStyle)

  return (
    <>
      {/* The sky is hidden inside the room so only one 3D scene renders at a time. */}
      {view !== 'room' && <SkyScene variant={view === 'checkin' ? 'blue' : 'pink'} />}
      <AnimatePresence mode="wait">
        {view === 'checkin' && (
          <motion.main key="checkin" className="stage" {...fade}>
            <CheckIn onEnterRoom={() => setView('house')} />
          </motion.main>
        )}
        {view === 'house' && (
          <motion.main key="house" className="stage" {...fade}>
            <HouseScreen
              onBack={() => setView('checkin')}
              onEnter={(s) => {
                setStyle(s)
                setView('room')
              }}
            />
          </motion.main>
        )}
        {view === 'room' && (
          <motion.div key="room" {...fade}>
            <Suspense fallback={<p className="stage">Opening the door…</p>}>
              <RoomScreen initialStyle={style} onBack={() => setView('house')} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
