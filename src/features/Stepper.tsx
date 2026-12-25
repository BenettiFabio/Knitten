import { Icon } from '../ui/Icon'

export function Stepper({ label, value, min = 1, max, onChange }: { label: string; value: number; min?: number; max: number; onChange(v: number): void }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <button className="icon-button" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Meno ${label.toLowerCase()}`}>
        <Icon name="minus" />
      </button>
      <input
        type="number"
        min={min}
        max={max}
        aria-label={label}
        key={value}
        defaultValue={value}
        onBlur={(e) => {
          const v = Math.round(Number(e.target.value))
          if (v >= min && v <= max) onChange(v)
          else e.target.value = `${value}`
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button className="icon-button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`Più ${label.toLowerCase()}`}>
        <Icon name="plus" />
      </button>
    </div>
  )
}
