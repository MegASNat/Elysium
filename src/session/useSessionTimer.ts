import { useCallback, useEffect, useState } from 'react'
import { BREAK_MINUTES } from '../state/catalog'
import { MINUTE_MS } from '../state/flags'
import type { ClockState } from '../room/live/DeskClock'

/**
 * The session clock: set your time → Start → focus block → short break → set the next block.
 * Nothing runs until she presses Start (v4, Meg's request), and she picks any length she likes.
 * With ?fast, every minute is one second.
 */
export type Phase = 'ready' | 'focus' | 'break' | 'between'

type T = { phase: Phase; paused: boolean; blockMs: number; elapsed: number; focusedMs: number; breaks: number; blocks: number }

function tick(s: T, dt: number): T {
  if (s.paused || s.phase === 'between' || s.phase === 'ready') return s
  const elapsed = s.elapsed + dt
  const focusedMs = s.phase === 'focus' ? s.focusedMs + dt : s.focusedMs
  if (elapsed < s.blockMs) return { ...s, elapsed, focusedMs }
  if (s.phase === 'focus') return { ...s, phase: 'break', elapsed: 0, blockMs: BREAK_MINUTES * MINUTE_MS, focusedMs, breaks: s.breaks + 1 }
  return { ...s, phase: 'between', elapsed: 0, focusedMs }
}

/** Focus lengths she can pick (minutes). */
export const MIN_BLOCK = 1
export const MAX_BLOCK = 180

export function useSessionTimer(active: boolean) {
  const [s, set] = useState<T>(() => ({ phase: 'ready', paused: false, blockMs: 0, elapsed: 0, focusedMs: 0, breaks: 0, blocks: 0 }))
  const running = active && (s.phase === 'focus' || s.phase === 'break')

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const dt = now - last
      last = now
      set((prev) => tick(prev, dt))
    }, 250)
    return () => clearInterval(id)
  }, [running])

  const start = useCallback((minutes: number) => {
    const m = Math.min(MAX_BLOCK, Math.max(MIN_BLOCK, Math.round(minutes)))
    set((p) => ({ ...p, phase: 'focus', paused: false, elapsed: 0, blockMs: m * MINUTE_MS, blocks: p.blocks + 1 }))
  }, [])
  const togglePause = useCallback(() => set((p) => (p.phase === 'focus' || p.phase === 'break' ? { ...p, paused: !p.paused } : p)), [])
  /** After the break: back to "set your time" for the next block. */
  const keepGoing = useCallback(() => set((p) => ({ ...p, phase: 'ready', paused: false, elapsed: 0 })), [])
  /** Changed her mind about the time: stop this block (keeping what she focused) and set it again. */
  const cancel = useCallback(
    () => set((p) => (p.phase === 'focus' || p.phase === 'break' ? { ...p, phase: 'ready', paused: false, elapsed: 0, blocks: Math.max(0, p.blocks - 1) } : p)),
    [],
  )
  /** Skip the rest of the break. */
  const endBreak = useCallback(() => set((p) => (p.phase === 'break' ? { ...p, phase: 'ready', paused: false, elapsed: 0 } : p)), [])

  const left = Math.max(0, s.blockMs - s.elapsed)
  const clock: ClockState =
    active && (s.phase === 'focus' || s.phase === 'break')
      ? { phase: s.paused ? 'paused' : s.phase, fraction: left / s.blockMs, minutesLeft: Math.ceil(left / MINUTE_MS) }
      : { phase: 'idle', fraction: 0, minutesLeft: 0 }

  return {
    phase: s.phase,
    msLeft: s.phase === 'focus' || s.phase === 'break' ? left : 0,
    paused: s.paused,
    breaks: s.breaks,
    blocks: s.blocks,
    clock,
    focusedMinutes: Math.round(s.focusedMs / MINUTE_MS),
    start,
    togglePause,
    keepGoing,
    endBreak,
    cancel,
  }
}
