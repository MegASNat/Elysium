import type { FeelingId } from './feelings'

/**
 * Check-ins are saved only in this browser (localStorage). Nothing leaves the
 * device. Bump STORAGE_KEY's version suffix if the shape changes.
 */
export type CheckInRecord = {
  at: string // ISO timestamp
  feeling: FeelingId
  readinessBefore: number
  readinessAfter: number
  reflection: string
}

const STORAGE_KEY = 'elysium.checkins.v1'

export function loadCheckIns(): CheckInRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CheckInRecord[]) : []
  } catch {
    return []
  }
}

export function saveCheckIn(record: CheckInRecord): void {
  try {
    const all = loadCheckIns()
    all.push(record)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(-100)))
  } catch {
    // Storage can be full or disabled (private mode). The ritual still works.
  }
}
