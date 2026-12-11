import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { HouseDrawing } from './HouseDrawing'
import { HOUSE_ROOMS, ROOM_STYLES, loadRoomStyle, saveRoomStyle, type RoomStyleId } from './rooms'

/**
 * After the check-in: the student walks up to their house. Clicking it opens
 * the door and shows the rooms inside. Picking a style enters the 3D room.
 */
type Props = {
  onEnter: (style: RoomStyleId) => void
  onBack: () => void
}

const ease = [0.22, 1, 0.36, 1] as const

export function HouseScreen({ onEnter, onBack }: Props) {
  const [open, setOpen] = useState(false)
  const [style, setStyle] = useState<RoomStyleId>(loadRoomStyle)
  const roomsRef = useRef<HTMLDivElement>(null)

  function enter() {
    saveRoomStyle(style)
    onEnter(style)
  }

  return (
    <div className="house">
      <motion.button
        type="button"
        className={`house__button ${open ? 'is-open' : ''}`}
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label="Open your house"
        whileHover={open ? undefined : { y: -4 }}
        transition={{ duration: 0.9, ease }}
      >
        <HouseDrawing rooms={HOUSE_ROOMS.length} open={open} />
      </motion.button>

      <AnimatePresence mode="wait">
        {!open ? (
          <motion.p
            key="hint"
            className="house__hint"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            Welcome home. Tap the house to go inside.
          </motion.p>
        ) : (
          <motion.div
            key="rooms"
            ref={roomsRef}
            className="rooms"
            initial={{ opacity: 0, y: 20, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, ease, delay: 0.35 }}
            // On short screens, glide the room cards into view once they appear.
            onAnimationComplete={() => roomsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
          >
            {HOUSE_ROOMS.map((room) => (
              <section key={room.id} className="card room-card">
                <h2>{room.name}</h2>
                <p className="muted">{room.purpose}</p>
                <div className="styles" role="radiogroup" aria-label="Room style">
                  {ROOM_STYLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={style === s.id}
                      className={`style-pick ${style === s.id ? 'is-selected' : ''}`}
                      onClick={() => setStyle(s.id)}
                    >
                      <span className="style-pick__swatch" aria-hidden="true">
                        {s.swatch.map((c) => (
                          <span key={c} style={{ background: c }} />
                        ))}
                      </span>
                      <strong>{s.name}</strong>
                      <span className="style-pick__blurb">{s.blurb}</span>
                    </button>
                  ))}
                </div>
                <button className="btn btn--rose" onClick={enter}>
                  Enter the room
                </button>
              </section>
            ))}
            <div className="room-card room-card--locked" aria-disabled="true">
              <span aria-hidden="true">＋</span>
              <p>More rooms unlock as you keep checking in.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button className="link-back" onClick={onBack}>
        ← Back to check-in
      </button>
    </div>
  )
}

/**
 * The house as a doorway (v2): right after "I'll start anyway" she walks up to her house,
 * the door opens by itself, and she steps straight into the focus room. No choices here.
 */
export function HouseDoorway({ onEnter, reduced }: { onEnter: () => void; reduced: boolean }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setOpen(true), reduced ? 100 : 900)
    const b = setTimeout(onEnter, reduced ? 900 : 2600)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [onEnter, reduced])
  return (
    <div className="house">
      <motion.div
        className={`house__button ${open ? 'is-open' : ''}`}
        animate={reduced ? undefined : { scale: open ? 1.08 : 1 }}
        transition={{ duration: 1.6, ease }}
      >
        <HouseDrawing rooms={HOUSE_ROOMS.length} open={open} />
      </motion.div>
      <p className="house__door-note">Welcome home. Your room is ready.</p>
      <button className="link-quiet" onClick={onEnter}>
        Go in now
      </button>
    </div>
  )
}
