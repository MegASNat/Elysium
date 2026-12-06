import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { FEELINGS, type Feeling } from './feelings'
import { ReadinessScale } from './ReadinessScale'
import { BreathingOrb } from './BreathingOrb'
import { saveCheckIn } from './storage'

/**
 * The pre-study ritual (about 3 minutes):
 *   welcome → name the feeling + rate readiness → matched prompt + reset
 *   → re-rate readiness → door to the room
 *
 * Step state is local. When the 3D room exists, `onEnterRoom` will switch views.
 */
type Step = 'welcome' | 'feeling' | 'reflect' | 'rerate' | 'done'
const ORDER: Step[] = ['welcome', 'feeling', 'reflect', 'rerate', 'done']

const fade = {
  initial: { opacity: 0, y: 16, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -12, filter: 'blur(6px)' },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
}

type Props = { onEnterRoom?: () => void }

export function CheckIn({ onEnterRoom }: Props) {
  const [step, setStep] = useState<Step>('welcome')
  const [feeling, setFeeling] = useState<Feeling | null>(null)
  const [before, setBefore] = useState<number | null>(null)
  const [after, setAfter] = useState<number | null>(null)
  const [reflection, setReflection] = useState('')

  const stepIndex = ORDER.indexOf(step)

  function finish() {
    if (feeling && before && after) {
      saveCheckIn({
        at: new Date().toISOString(),
        feeling: feeling.id,
        readinessBefore: before,
        readinessAfter: after,
        reflection: reflection.trim(),
      })
    }
    setStep('done')
  }

  function restart() {
    setFeeling(null)
    setBefore(null)
    setAfter(null)
    setReflection('')
    setStep('welcome')
  }

  return (
    <section className="card" aria-live="polite">
      {stepIndex > 0 && stepIndex < ORDER.length - 1 && (
        <div className="progress" aria-label={`Step ${stepIndex} of 3`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`progress__dot ${n <= stepIndex ? 'is-on' : ''}`} />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === 'welcome' && (
          <motion.div key="welcome" {...fade} className="step">
            <p className="eyebrow">SkyRoom</p>
            <h1>Take a breath before you study.</h1>
            <p className="muted">
              A three-minute check-in to notice how you’re arriving, so you can start from a calmer
              place.
            </p>
            <button className="btn" onClick={() => setStep('feeling')}>
              Begin check-in
            </button>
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
            <ReadinessScale
              label="How ready do you feel to study?"
              value={before}
              onChange={setBefore}
            />
            <button className="btn" disabled={!feeling || !before} onClick={() => setStep('reflect')}>
              Continue
            </button>
          </motion.div>
        )}

        {step === 'reflect' && feeling && (
          <motion.div key="reflect" {...fade} className="step">
            <p className="muted">{feeling.acknowledgement}</p>
            <h2>{feeling.prompt}</h2>
            <textarea
              className="input"
              rows={3}
              placeholder={feeling.placeholder}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              aria-label={feeling.prompt}
            />
            <div className="reset">
              <BreathingOrb />
              <p>{feeling.reset}</p>
            </div>
            <button className="btn" onClick={() => setStep('rerate')}>
              I’m ready to re-check
            </button>
          </motion.div>
        )}

        {step === 'rerate' && (
          <motion.div key="rerate" {...fade} className="step">
            <h2>And now?</h2>
            <ReadinessScale label="How ready do you feel to study now?" value={after} onChange={setAfter} />
            <button className="btn" disabled={!after} onClick={finish}>
              Save check-in
            </button>
          </motion.div>
        )}

        {step === 'done' && (
          <motion.div key="done" {...fade} className="step">
            <h2>{doneHeadline(before, after)}</h2>
            <p className="muted">Your room is waiting. (The 3D room is the next milestone.)</p>
            <div className="row">
              <button className="btn" onClick={onEnterRoom} disabled={!onEnterRoom}>
                Enter my room
              </button>
              <button className="btn btn--ghost" onClick={restart}>
                Check in again
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function doneHeadline(before: number | null, after: number | null): string {
  if (!before || !after) return 'Thanks for checking in.'
  if (after > before) return `From ${before} to ${after}. That shift is real.`
  if (after === before) return 'Steady is okay. You showed up, and that counts.'
  return 'Thank you for being honest. Go gently, and keep this session small.'
}
