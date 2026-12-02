import { MAX_COPIES } from '../../netlify-lib/copies.js'

export default function CopiesStepper({ value, onChange, disabled }) {
  return (
    <div className="so-stepper" style={{ margin: 0 }}>
      <button type="button" className="so-stepper__btn" onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Fewer copies">−</button>
      <span className="so-stepper__value" style={{ textAlign: 'center' }}>{value}</span>
      <button type="button" className="so-stepper__btn" onClick={() => onChange(value + 1)} disabled={disabled || value >= MAX_COPIES} aria-label="More copies">+</button>
    </div>
  )
}
