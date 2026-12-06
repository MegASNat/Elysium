import { motion } from 'motion/react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

/**
 * A soft orb that grows for 4s (breathe in) and shrinks for 6s (breathe out).
 * With reduced motion it stays still and the text guides instead.
 */
export function BreathingOrb() {
  const reduced = usePrefersReducedMotion()
  return (
    <div className="orb-wrap" aria-hidden="true">
      <motion.div
        className="orb"
        animate={reduced ? undefined : { scale: [0.7, 1, 0.7] }}
        transition={{ duration: 10, times: [0, 0.4, 1], repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}
