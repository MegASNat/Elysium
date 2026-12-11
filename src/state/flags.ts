/** URL switches for demos: ?fast turns minutes into seconds, ?demo seeds sample data. */
const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()
export const FAST = params.has('fast')
export const DEMO = params.has('demo')
/** Milliseconds in one "minute" of the timer. */
export const MINUTE_MS = FAST ? 1000 : 60000
