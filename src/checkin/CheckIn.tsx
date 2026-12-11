import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { FEELINGS, type Feeling } from './feelings'
import { ReadinessScale } from './ReadinessScale'
import { useElysium } from '../state/store'
import { daysUntil, pastNotes } from '../state/stats'
import { ANXIOUS_FIRST_BLOCK } from '../state/catalog'

/**
 * The check-in ritual (1 to 3 minutes):
 *   welcome → name the feeling + readiness → matched prompt (+ a note from past you)
 *   → "I'll start anyway".
 * Nothing is saved until she presses start; then App creates the session.
 */
export type CheckInResult = { feeling: Feeling; before: number; promptId: string; answer: string }

type Step = 'welcome' | 'feeling' | 'prompt'

const fade = {
  initial: { opacity: 0, y: 16, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -12, filter: 'blur(6px)' },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
}

type Props = {
  onStart: (r: CheckInResult) => void
  onVisitRoom?: () => void
  onJournal?: () => void
}

export function CheckIn({ onStart, onVisitRoom, onJournal }: Props) {
  const { profile, sessions } = useElysium()
  const [step, setStep] = useState<Step>('welcome')
  const [feeling, setFeeling] = useState<Feeling | null>(null)
  const [before, setBefore] = useState<number | null>(null)
  const [answer, setAnswer] = useState('')

  // Rotate between each feeling's two prompts so they don't repeat every time.
  const prompt = feeling ? feeling.prompts[sessions.filter((s) => s.feeling === feeling.id).length % feeling.prompts.length] : null
  // Her own words from a good day, shown when she's anxious or unsure.
  const note = useMemo(() => {
    if (!feeling || !['anxious', 'unsure'].includes(feeling.id)) return null
    const notes = pastNotes(sessions)
    return notes.length ? notes[Math.floor(Math.random() * notes.length)] : null
  }, [feeling, sessions])

  const exam = profile.exams
    .map((e) => ({ ...e, days: daysUntil(e.date) }))
    .filter((e) => e.days >= 0 && e.days <= 7)
    .sort((a, b) => a.days - b.days)[0]

  const blockMinutes = feeling?.shortBlock ? ANXIOUS_FIRST_BLOCK : profile.timerMinutes
  const stepIndex = step === 'feeling' ? 1 : step === 'prompt' ? 2 : 0

  return (
    <section className="card" aria-live="polite">
      {stepIndex > 0 && (
        <div className="progress" aria-label={`Step ${stepIndex} of 2`}>
          {[1, 2].map((n) => (
            <span key={n} className={`progress__dot ${n <= stepIndex ? 'is-on' : ''}`} />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 'welcome' && (
          <motion.div key="welcome" {...fade} className="step">
            <p className="eyebrow">Elysium</p>
            <h1>Take a breath before you study.</h1>
            <p className="muted">A short check-in to notice how you’re arriving, so you can start from a calmer place.</p>
            {exam && (
              <p className="notice">
                Your {exam.name} is {exam.days === 0 ? 'today' : exam.days === 1 ? 'tomorrow' : `in ${exam.days} days`}. A check-in can make
                this week a little easier.
              </p>
            )}
            <button className="btn" onClick={() => setStep('feeling')}>
              Begin check-in
            </button>
            {(onVisitRoom || onJournal) && sessions.length > 0 && (
              <div className="row row--quiet">
                {onVisitRoom && (
                  <button className="link-quiet" onClick={onVisitRoom}>
                    Visit my room
                  </button>
                )}
                {onJournal && (
                  <button className="link-quiet" onClick={onJournal}>
                    My journal
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}

        {step === 'feeling' && (
          <motion.div key="feeling" {...fade} className="step">
            <h2>How are you arriving today?</h2>
            <div className="chips" role="radiogroup" aria-label="Pick the feeling that fits best">
              {FEELINGS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={feeling?.id === f.id}
                  className={`chip ${feeling?.id === f.id ? 'is-selected' : ''}`}
                  onClick={() => setFeeling(f)}
                >
                  <span aria-hidden="true">{f.emoji}</span> {f.label}
                </button>
              ))}
            </div>
            <ReadinessScale label="How ready do you feel to start?" value={before} onChange={setBefore} />
            <button className="btn" disabled={!feeling || !before} onClick={() => setStep('prompt')}>
              Continue
            </button>
          </motion.div>
        )}

        {step === 'prompt' && feeling && prompt && before && (
          <motion.div key="prompt" {...fade} className="step">
            <p className="muted">{feeling.acknowledgement}</p>
            {note && (
              <blockquote className="past-note">
                <span className="past-note__label">A note from past you</span>“{note.text}”
              </blockquote>
            )}
            <h2>{prompt.text}</h2>
            <textarea
              className="input"
              rows={3}
              placeholder={prompt.placeholder}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              aria-label={prompt.text}
            />
            <p className="muted small">
              {feeling.shortBlock
                ? `Your first block is just ${blockMinutes} minutes. Small is enough.`
                : `Your first block is ${blockMinutes} minutes.`}
            </p>
            <button className="btn btn--brave" onClick={() => onStart({ feeling, before, promptId: prompt.id, answer: answer.trim() })}>
              I’ll start anyway
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
