/**
 * The feelings a student can name before studying, each with a matching
 * reflection prompt and a small reset. Wording is gentle and non-clinical.
 *
 * This is content, not logic: edit freely. Keep prompts short (one sentence
 * to read, one to answer) so the whole ritual stays around 3 minutes.
 */
export type FeelingId =
  | 'anxious'
  | 'overwhelmed'
  | 'drained'
  | 'avoiding'
  | 'scattered'
  | 'steady'

export type Feeling = {
  id: FeelingId
  label: string
  emoji: string
  /** Shown after the user picks the feeling. */
  acknowledgement: string
  /** The reflection question. */
  prompt: string
  /** Placeholder text inside the answer box. */
  placeholder: string
  /** A tiny, concrete reset suggestion. */
  reset: string
}

export const FEELINGS: Feeling[] = [
  {
    id: 'anxious',
    label: 'Anxious about a test',
    emoji: '🌧️',
    acknowledgement: 'That tight feeling makes sense. It means this matters to you.',
    prompt: 'What is one thing you already know about this topic, even a small one?',
    placeholder: 'I already know…',
    reset: 'Breathe in for 4, out for 6. Longer out-breaths tell your body it is safe.',
  },
  {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    emoji: '🌫️',
    acknowledgement: 'When everything feels urgent, nothing feels possible. Let’s shrink it.',
    prompt: 'If you could only do one small piece today, which piece would it be?',
    placeholder: 'The one piece is…',
    reset: 'Write the rest down somewhere safe. You do not have to hold it all right now.',
  },
  {
    id: 'drained',
    label: 'Drained or burnt out',
    emoji: '🌙',
    acknowledgement: 'Being tired is information, not failure.',
    prompt: 'What would a gentle, realistic study session look like for you today?',
    placeholder: 'Today, gentle looks like…',
    reset: 'Drink some water and roll your shoulders back three times before you start.',
  },
  {
    id: 'avoiding',
    label: 'Avoiding it',
    emoji: '🍃',
    acknowledgement: 'Avoiding usually protects us from a feeling. That’s human.',
    prompt: 'What feels hardest about starting right now?',
    placeholder: 'The hardest part is…',
    reset: 'Agree to just 5 minutes. You can stop after that if you want to.',
  },
  {
    id: 'scattered',
    label: 'Distracted, scattered',
    emoji: '🪁',
    acknowledgement: 'Your mind is busy. Let’s give it somewhere to land.',
    prompt: 'What is on your mind that you can set down until after this session?',
    placeholder: 'I’m setting down…',
    reset: 'Put your phone face down or in another room for this session.',
  },
  {
    id: 'steady',
    label: 'Calm and ready',
    emoji: '☀️',
    acknowledgement: 'Lovely. Let’s protect that feeling.',
    prompt: 'What do you want to have finished when this session ends?',
    placeholder: 'By the end, I want to…',
    reset: 'Pick a session length now, so future-you knows when to rest.',
  },
]

export const READINESS_LABELS: Record<number, string> = {
  1: 'Not at all',
  2: 'A little',
  3: 'Somewhat',
  4: 'Mostly',
  5: 'Fully ready',
}
