import { useEffect, useRef, type KeyboardEvent } from 'react'
import { roundToStep } from '../lib/format'
import { Button } from './Button'
import { RollingNumber } from './RollingNumber'

export interface StepperProps {
  value: number
  step: number
  min?: number
  max: number
  /** Short unit shown beside the value, e.g. "KG". */
  unit: string
  /** Spoken unit, e.g. "kilograms". */
  unitName: string
  label: string
  onChange: (value: number) => void
  disabled?: boolean
}

const MinusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M5 12h14" />
  </svg>
)

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export function Stepper({
  value,
  step,
  min = 0,
  max,
  unit,
  unitName,
  label,
  onChange,
  disabled = false,
}: StepperProps) {
  // Latest value, so several taps before a re-render still add up correctly
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])

  const commit = (next: number) => {
    const clamped = roundToStep(Math.min(Math.max(next, min), max), step)
    if (clamped === latest.current) return
    latest.current = clamped
    onChange(clamped)
  }
  const nudge = (delta: number) => commit(latest.current + delta)

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const keys: Record<string, () => void> = {
      ArrowUp: () => nudge(step),
      ArrowDown: () => nudge(-step),
      PageUp: () => nudge(step * 10),
      PageDown: () => nudge(-step * 10),
      Home: () => commit(min),
      End: () => commit(max),
    }
    const action = keys[event.key]
    if (!action || disabled) return
    event.preventDefault()
    action()
  }

  const lowerLabel = label.toLowerCase()

  return (
    <div>
      {/* One 0.4 per pixel: the disabled buttons dim themselves, label and value dim here */}
      <div className={`type-label mb-3 text-text-mid ${disabled ? 'opacity-40' : ''}`}>{label}</div>
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="icon-l"
          icon={<MinusIcon />}
          aria-label={`Decrease ${lowerLabel} by ${step} ${unitName}`}
          disabled={disabled || value <= min}
          onClick={() => nudge(-step)}
        />
        <div className={`flex min-w-0 items-baseline justify-center gap-2 ${disabled ? 'opacity-40' : ''}`}>
          <div
            role="spinbutton"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-valuenow={value}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuetext={`${value} ${unitName}`}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            className="type-display-xl rounded-s text-text-hi"
          >
            <RollingNumber value={value} />
          </div>
          <span className="type-label text-text-mid">{unit}</span>
        </div>
        <Button
          variant="secondary"
          size="icon-l"
          icon={<PlusIcon />}
          aria-label={`Increase ${lowerLabel} by ${step} ${unitName}`}
          disabled={disabled || value >= max}
          onClick={() => nudge(step)}
        />
      </div>
    </div>
  )
}
