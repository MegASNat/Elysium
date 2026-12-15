import type { RoomStyleId } from '../house/rooms'

export type FeelingId = 'anxious' | 'overwhelmed' | 'tired' | 'unsure' | 'okay' | 'ready'
export type PaletteId = 'original' | 'blush' | 'sage' | 'sky' | 'lavender'
export type TreeId = 'olive' | 'lemon' | 'blossom'
export type CompanionId = 'cat' | 'dog' | 'bunny'
export type WeatherId = 'clouds' | 'rain' | 'snow' | 'sun'

/** Choices made at setup or in settings. Never changed during a session. */
export type Profile = {
  /** Local account (v3): username and a salted SHA-256 hash of the password. */
  username?: string
  passHash?: string
  setupDone: boolean
  palette: PaletteId
  tree: TreeId
  companion: CompanionId
  style: RoomStyleId
  weather: WeatherId
  music: boolean
  timerMinutes: number
  muteEncouragement: boolean
  exams: { id: string; name: string; date: string }[] // date: YYYY-MM-DD
  /** Gifts she has placed in her room (ids from REWARDS). */
  decor?: string[]
  /** Colour of the drifting fireflies once that gift is open (FIREFLY_COLORS id). */
  fireflyColor?: string
  /** Highest tree stage whose gifts she has already seen, for the "new gift" dot. */
  seenGiftStage?: number
}

/** One study session. Created when she presses "I'll start anyway". */
export type Session = {
  id: string
  startedAt: string // ISO
  feeling: FeelingId
  before: number // 1-5
  promptId: string
  answer: string
  /** Started after an anxious, overwhelmed or unsure check-in. Earns a book. */
  brave: boolean
  /** Filled in after the session. */
  after?: number
  focusedMinutes?: number
  bookTitle?: string
  noteToFuture?: string
  endedAt?: string
}
