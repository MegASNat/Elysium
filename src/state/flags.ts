/** URL switches for demos: ?fast turns minutes into seconds, ?demo seeds sample data, ?hour=18 shows that time of day. */
const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()
export const FAST = params.has('fast')
export const DEMO = params.has('demo')
/** Milliseconds in one "minute" of the timer. */
export const MINUTE_MS = FAST ? 1000 : 60000
/** Pretend it is this hour (0-23) for the window and room light, e.g. ?hour=18 for sunset. */
export const HOUR = params.has('hour') ? Number(params.get('hour')) : null
