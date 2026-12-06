import { READINESS_LABELS } from './feelings'

type Props = {
  value: number | null
  onChange: (value: number) => void
  label: string
}

/** Five soft, tappable circles. Big hit targets, keyboard friendly. */
export function ReadinessScale({ value, onChange, label }: Props) {
  return (
    <fieldset className="scale">
      <legend className="scale__legend">{label}</legend>
      <div className="scale__row" role="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} of 5, ${READINESS_LABELS[n]}`}
            className={`scale__dot ${value === n ? 'is-selected' : ''}`}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="scale__ends" aria-hidden="true">
        <span>{READINESS_LABELS[1]}</span>
        <span>{READINESS_LABELS[5]}</span>
      </div>
    </fieldset>
  )
}
