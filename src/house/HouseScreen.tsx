import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { HouseDrawing } from './HouseDrawing'
import { HOUSES, HOUSE_ROOMS, type RoomStyleId } from './rooms'

/**
 * After the check-in (v3): she walks up to her house and taps it to open the door.
 * Under it is the list of houses, by name only. Picking one enters it.
 */
const ease = [0.22, 1, 0.36, 1] as const

export function HouseScreen({ onEnter, startOpen = false }: { onEnter: (style: RoomStyleId) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen)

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
          <motion.p key="hint" className="house__hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Welcome home. Tap the house to go inside.
          </motion.p>
        ) : (
          <motion.ul
            key="houses"
            className="house-list"
            aria-label="Your houses"
            initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.7, ease, delay: 0.3 }}
          >
            {HOUSES.map((h) => (
              <li key={h.id}>
                <button
                  className={`house-list__item ${h.style ? '' : 'is-locked'}`}
                  disabled={!h.style}
                  onClick={() => h.style && onEnter(h.style)}
                >
                  <strong>{h.name}</strong>
                  {!h.style && <span className="small">Coming soon</span>}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
