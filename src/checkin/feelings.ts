import type { FeelingId } from '../state/types'

/**
 * The six feelings and their matched prompts (two each, twelve in total).
 * Content only: edit the wording freely. Keep prompts short.
 * Research behind the prompts is linked in the feature list (docs/PRD.md).
 */
export type Feeling = {
  id: FeelingId
  label: string
  emoji: string
  /** Starting after this check-in counts as a brave start (earns a book). */
  brave: boolean
  /** Gets a 10-minute first block instead of the usual length. */
  shortBlock: boolean
  acknowledgement: string
  prompts: { id: string; text: string; placeholder: string }[]
}

export const FEELINGS: Feeling[] = [
  {
    id: 'anxious',
    label: 'Anxious',
    emoji: '🌧️',
    brave: true,
    shortBlock: true,
    acknowledgement: 'That tight feeling means this matters to you. Naming it already helps.',
    prompts: [
      { id: 'anxious-0', text: 'Write your worry about this in 3 lines.', placeholder: 'I’m worried that…' },
      { id: 'anxious-1', text: 'What is the smallest piece you could do in the next 10 minutes?', placeholder: 'The smallest piece is…' },
    ],
  },
  {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    emoji: '🌫️',
    brave: true,
    shortBlock: true,
    acknowledgement: 'When everything feels urgent, nothing feels possible. Let’s shrink it.',
    prompts: [
      { id: 'overwhelmed-0', text: 'Name the one task for the next block.', placeholder: 'Just this one thing:' },
      { id: 'overwhelmed-1', text: 'List what’s on your plate, then circle only one.', placeholder: 'Everything, then the one…' },
    ],
  },
  {
    id: 'tired',
    label: 'Tired',
    emoji: '🌙',
    brave: false,
    shortBlock: false,
    acknowledgement: 'Being tired is information, not failure.',
    prompts: [
      { id: 'tired-0', text: 'You’re allowed to be tired. What would a gentle session look like today?', placeholder: 'Gentle today looks like…' },
      { id: 'tired-1', text: 'Forgive yourself for yesterday’s plan. What’s one thing you can do now?', placeholder: 'One thing I can do…' },
    ],
  },
  {
    id: 'unsure',
    label: 'Unsure',
    emoji: '🍃',
    brave: true,
    shortBlock: false,
    acknowledgement: 'Not knowing where to begin is normal. You only need a first step.',
    prompts: [
      { id: 'unsure-0', text: 'What’s one question you want answered by the end?', placeholder: 'By the end I’ll know…' },
      { id: 'unsure-1', text: 'Write what you already know about this, even one line.', placeholder: 'I already know…' },
    ],
  },
  {
    id: 'okay',
    label: 'Okay',
    emoji: '⛅',
    brave: false,
    shortBlock: false,
    acknowledgement: 'Okay is a fine place to start from.',
    prompts: [
      { id: 'okay-0', text: 'What would make this session feel worth it?', placeholder: 'It’ll be worth it if…' },
      { id: 'okay-1', text: 'Pick one thing to finish, and how you’ll know it’s done.', placeholder: 'Done looks like…' },
    ],
  },
  {
    id: 'ready',
    label: 'Ready',
    emoji: '☀️',
    brave: false,
    shortBlock: false,
    acknowledgement: 'Lovely. Let’s protect that feeling.',
    prompts: [
      { id: 'ready-0', text: 'What do you want to have done when the timer rings?', placeholder: 'When it rings I’ll have…' },
      { id: 'ready-1', text: 'While you’re strong: what’s the hardest part you could tackle first?', placeholder: 'The hardest part is…' },
    ],
  },
]

export const feelingById = (id: FeelingId) => FEELINGS.find((f) => f.id === id)!

export const READINESS_LABELS: Record<number, string> = {
  1: 'Not at all',
  2: 'A little',
  3: 'Somewhat',
  4: 'Mostly',
  5: 'Fully ready',
}

/** Spine colours for brave-start books, by feeling. */
export const BOOK_COLORS: Record<FeelingId, string[]> = {
  anxious: ['#6f8fb3', '#5d7ea6', '#86a3c4'],
  overwhelmed: ['#9b8ac0', '#8a79b3', '#b3a3d1'],
  unsure: ['#d1a457', '#c39245', '#e0b96f'],
  tired: ['#8fae8b', '#7d9d7a', '#a3c09f'],
  okay: ['#c9a27a', '#b78f68', '#d9b892'],
  ready: ['#d98b7a', '#c77867', '#e6a394'],
}
