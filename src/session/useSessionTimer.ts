import { useCallback, useEffect, useState } from 'react'
import { BREAK_MINUTES } from '../state/catalog'
import { MINUTE_MS } from '../state/flags'
import type { ClockState } from '../room/live/DeskClock'

/**
 * The session clock: focus block → short break → "keep going or finish?".
 * The first block can be shorter (10 min after an anxious or overwhelmed check-in);
 * later blocks use her chosen length. With ?fast, every minute is one second.
 */
export type Phase = 'focus' | 'break' | 'between'

type T = { phase: Phase; paused: boolean; blockMs: number; elapsed: number; focusedMs: number; breaks: number }

function tick(s: T, dt: number): T {
  if (s.paused || s.phase === 'between') return s
  const elapsed = s.elapsed + dt
  const focusedMs = s.phase === 'focus' ? s.focusedMs + dt : s.focusedMs
  if (elapsed < s.blockMs) return { ...s, elapsed, focusedMs }
  if (s.phase === 'focus') return { ...s, phase: 'break', elapsed: 0, blockMs: BREAK_MINUTES * MINUTE_MS, focusedMs, breaks: s.breaks + 1 }
  return { ...s, phase: 'between', elapsed: 0, focusedMs }
}

export function useSessionTimer(active: boolean, firstBlockMin: number, nextBlockMin: number) {
  const [s, set] = useState<T>(() => ({ phase: 'focus', paused: false, blockMs: firstBlockMin * MINUTE_MS, elapsed: 0, focusedMs: 0, breaks: 0 }))

  useEffect(() => {
    if (!active) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const dt = now - last
      last = now
      set((prev) => tick(prev, dt))
    }, 250)
    return () => clearInterval(id)
  }, [active])

  const togglePause = useCallback(() => set((p) => ({ ...p, paused: !p.paused })), [])
  const keepGoing = useCallback(
    () => set((p) => ({ ...p, phase: 'focus', paused: false, elapsed: 0, blockMs: nextBlockMin * MINUTE_MS })),
    [nextBlockMin],
  )

  const left = Math.max(0, s.blockMs - s.elapsed)
  const clock: ClockState = active
    ? {
        phase: s.paused ? 'paused' : s.phase,
        fraction: s.phase === 'between' ? 0 : left / s.blockMs,
        minutesLeft: Math.ceil(left / MINUTE_MS),
      }
    : { phase: 'idle', fraction: 0, minutesLeft: 0 }

  return {
    phase: s.phase,
    msLeft: s.phase === 'between' ? 0 : left,
    paused: s.paused,
    breaks: s.breaks,
    clock,
    focusedMinutes: Math.round(s.focusedMs / MINUTE_MS),
    togglePause,
    keepGoing,
  }
}
