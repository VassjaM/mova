import { useId } from 'react'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Visible label; it is also the accessible name. */
  label: string
  hint?: string
  /** Shows the state but cannot be toggled (e.g. a setting that is fixed once data exists). */
  disabled?: boolean
}

/** Toggle row (spec 06 §4.8): a 48 px button with a visible label and an optional quiet hint. */
export function Switch({ checked, onChange, label, hint, disabled = false }: SwitchProps) {
  const labelId = useId()
  const hintId = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={hint ? hintId : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="pressable row-hover flex min-h-12 w-full items-center justify-between gap-4 rounded-m text-left"
    >
      <span className="flex min-w-0 flex-col">
        <span id={labelId} className="type-body-m text-text-hi">
          {label}
        </span>
        {hint ? (
          <span id={hintId} className="type-body-s text-text-low">
            {hint}
          </span>
        ) : null}
      </span>
      {/* The thumb moves with a transform transition; reduced motion makes it jump (index.css) */}
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${disabled ? 'opacity-60' : ''} ${checked ? 'bg-primary' : 'bg-surface-3'}`}
      >
        <span
          className={`absolute left-1 top-1 size-6 rounded-full transition-transform duration-(--dur-fast) ease-snappy ${
            checked ? 'translate-x-6 bg-primary-ink' : 'translate-x-0 bg-text-mid'
          }`}
        />
      </span>
    </button>
  )
}
