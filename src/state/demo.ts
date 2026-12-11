import type { FeelingId, Session } from './types'
import { newId } from './store'

/**
 * About three weeks of believable sample sessions, so a demo shows a filled
 * shelf, a grown tree and a real payoff stat. Loaded from Settings, or with
 * ?demo in the address when there is no data yet.
 */
export function demoSessions(now = new Date()): Session[] {
  const plan: [number, FeelingId, number, number, string?, string?][] = [
    // days ago, feeling, before, after, book title, note to future you
    [20, 'anxious', 2, 4, 'Bio quiz prep', 'You were scared and you still did it.'],
    [19, 'okay', 3, 4],
    [18, 'overwhelmed', 1, 3, 'One page at a time'],
    [17, 'unsure', 2, 3, 'Essay outline'],
    [15, 'tired', 2, 3],
    [14, 'anxious', 2, 4, 'Calc problem set', 'Ten minutes turned into forty. It always does.'],
    [13, 'overwhelmed', 2, 2, 'Did it scared'],
    [12, 'unsure', 3, 4, 'History notes'],
    [11, 'anxious', 1, 2, 'Rough day, still showed up'],
    [9, 'ready', 4, 5],
    [8, 'anxious', 2, 4, 'Chem flashcards', 'Breathe out longer than you breathe in.'],
    [7, 'overwhelmed', 2, 4, 'Midterm plan'],
    [6, 'unsure', 3, 3, 'Lab report intro'],
    [5, 'okay', 3, 4],
    [4, 'anxious', 2, 3, 'Calc midterm'],
    [3, 'tired', 2, 3],
    [2, 'overwhelmed', 1, 3, 'Small steps'],
    [1, 'anxious', 2, 4, 'Practice exam', 'Past you believes in you.'],
  ]
  return plan.map(([daysAgo, feeling, before, after, bookTitle, note]) => {
    const start = new Date(now)
    start.setDate(start.getDate() - daysAgo)
    start.setHours(16 + (daysAgo % 4), 10, 0, 0)
    const end = new Date(start.getTime() + 35 * 60000)
    const brave = feeling === 'anxious' || feeling === 'overwhelmed' || feeling === 'unsure'
    return {
      id: newId(),
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
      feeling,
      before,
      after,
      brave,
      promptId: `${feeling}-0`,
      answer: '',
      focusedMinutes: 35,
      bookTitle: brave ? bookTitle : undefined,
      noteToFuture: note,
    }
  })
}
