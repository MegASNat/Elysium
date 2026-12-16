import type { Session } from './types'

/**
 * Everything the room and journal show as "proof". Progress is computed from
 * the full history, so it can pause but never go backward.
 */
export const isHardStart = (s: Session) => s.brave

export function braveCount(sessions: Session[]): number {
  return sessions.filter((s) => s.brave).length
}

/** Monday-based week key, e.g. "2026-12-07". */
export function weekKey(iso: string): string {
  const d = new Date(iso)
  const day = (d.getDay() + 6) % 7
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - day)
  return d.toISOString().slice(0, 10)
}

export const TREE_STAGES = 6
export const BRAVE_STARTS_PER_STAGE = 3

/** The tree grows one stage for every week with 3 or more brave starts. It never shrinks. */
export function treeStage(sessions: Session[]): number {
  const perWeek = new Map<string, number>()
  for (const s of sessions) if (s.brave) perWeek.set(weekKey(s.startedAt), (perWeek.get(weekKey(s.startedAt)) ?? 0) + 1)
  const grownWeeks = [...perWeek.values()].filter((n) => n >= BRAVE_STARTS_PER_STAGE).length
  return Math.min(TREE_STAGES, grownWeeks)
}

export function braveStartsThisWeek(sessions: Session[], now = new Date()): number {
  const wk = weekKey(now.toISOString())
  return sessions.filter((s) => s.brave && weekKey(s.startedAt) === wk).length
}

/** Coming back: days in a week she checked in, and how many weeks reached the goal. */
export const RETURN_DAYS_PER_WEEK = 3

function daysPerWeek(sessions: Session[]): Map<string, Set<string>> {
  const weeks = new Map<string, Set<string>>()
  for (const s of sessions) {
    const d = new Date(s.startedAt)
    const day = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const wk = weekKey(s.startedAt)
    if (!weeks.has(wk)) weeks.set(wk, new Set())
    weeks.get(wk)!.add(day)
  }
  return weeks
}

export function returnDaysThisWeek(sessions: Session[], now = new Date()): number {
  return daysPerWeek(sessions).get(weekKey(now.toISOString()))?.size ?? 0
}

/** Weeks with 3+ days of coming back. Each one opens the next gift; it never goes down. */
export function returnWeeks(sessions: Session[]): number {
  return [...daysPerWeek(sessions).values()].filter((d) => d.size >= RETURN_DAYS_PER_WEEK).length
}

/** "On days you started anxious, you felt better afterward X out of Y times." */
export function payoff(sessions: Session[]) {
  const rated = sessions.filter((s) => s.brave && s.after != null)
  const better = rated.filter((s) => (s.after ?? 0) > s.before).length
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
  return {
    rated: rated.length,
    better,
    avgBefore: avg(rated.map((s) => s.before)),
    avgAfter: avg(rated.map((s) => s.after ?? 0)),
  }
}

/** Her own past notes, newest first. */
export function pastNotes(sessions: Session[]) {
  return sessions
    .filter((s) => s.noteToFuture && s.noteToFuture.trim())
    .map((s) => ({ text: s.noteToFuture!.trim(), at: s.endedAt ?? s.startedAt }))
    .reverse()
}

export function daysUntil(date: string, now = new Date()): number {
  const d = new Date(date + 'T00:00:00')
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - today.getTime()) / 86400000)
}
