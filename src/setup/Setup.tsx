import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { COMPANIONS, PALETTES, TREE_MESSAGE, TREES } from '../state/catalog'
import { updateProfile, useElysium } from '../state/store'
import type { CompanionId, PaletteId, TreeId } from '../state/types'

/**
 * First visit: exactly three choices, under a minute. Everything else starts
 * on calm defaults and can be changed later in Settings, never mid-session.
 */
type Step = 0 | 1 | 2

const fade = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
}

export function Setup({ onDone }: { onDone: () => void }) {
  const { profile } = useElysium()
  const [step, setStep] = useState<Step>(0)
  const [palette, setPalette] = useState<PaletteId>(profile.palette)
  const [tree, setTree] = useState<TreeId>(profile.tree)
  const [companion, setCompanion] = useState<CompanionId>(profile.companion)

  function finish() {
    updateProfile({ palette, tree, companion, setupDone: true })
    onDone()
  }

  return (
    <section className="card">
      <div className="progress" aria-label={`Setup step ${step + 1} of 3`}>
        {[0, 1, 2].map((n) => (
          <span key={n} className={`progress__dot ${n <= step ? 'is-on' : ''}`} />
        ))}
      </div>
      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="palette" {...fade} className="step">
            <p className="eyebrow">Welcome to Elysium</p>
            <h1>Make the room yours.</h1>
            <p className="muted">Pick a colour for your walls and sofa.</p>
            <div className="picks" role="radiogroup" aria-label="Room colour">
              {PALETTES.map((p) => (
                <button key={p.id} role="radio" aria-checked={palette === p.id} className={`pick ${palette === p.id ? 'is-selected' : ''}`} onClick={() => setPalette(p.id)}>
                  <span className="pick__swatch" aria-hidden="true">
                    {p.swatch.map((c) => (
                      <span key={c} style={{ background: c }} />
                    ))}
                  </span>
                  <strong>{p.name}</strong>
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => setStep(1)}>
              Next
            </button>
          </motion.div>
        )}
        {step === 1 && (
          <motion.div key="tree" {...fade} className="step">
            <h2>Choose your tree.</h2>
            <p className="muted">{TREE_MESSAGE}</p>
            <div className="picks" role="radiogroup" aria-label="Tree">
              {TREES.map((t) => (
                <button key={t.id} role="radio" aria-checked={tree === t.id} className={`pick ${tree === t.id ? 'is-selected' : ''}`} onClick={() => setTree(t.id)}>
                  <span className="pick__swatch" aria-hidden="true">
                    <span style={{ background: t.leaf }} />
                    <span style={{ background: t.accent }} />
                  </span>
                  <strong>{t.name}</strong>
                  <span className="pick__blurb">{t.blurb}</span>
                </button>
              ))}
            </div>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setStep(0)}>
                Back
              </button>
              <button className="btn" onClick={() => setStep(2)}>
                Next
              </button>
            </div>
          </motion.div>
        )}
        {step === 2 && (
          <motion.div key="companion" {...fade} className="step">
            <h2>Who keeps you company?</h2>
            <p className="muted">They nap while you focus and wake you for breaks.</p>
            <div className="picks" role="radiogroup" aria-label="Companion">
              {COMPANIONS.map((c) => (
                <button key={c.id} role="radio" aria-checked={companion === c.id} className={`pick ${companion === c.id ? 'is-selected' : ''}`} onClick={() => setCompanion(c.id)}>
                  <span className="pick__swatch" aria-hidden="true">
                    <span style={{ background: c.fur }} />
                    <span style={{ background: c.belly }} />
                  </span>
                  <strong>{c.name}</strong>
                  <span className="pick__blurb">{c.blurb}</span>
                </button>
              ))}
            </div>
            <p className="muted small">Weather, music and timer start on calm defaults (cloudy, soft music, 25 minutes). Everything stays on this device.</p>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setStep(1)}>
                Back
              </button>
              <button className="btn" onClick={finish}>
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
