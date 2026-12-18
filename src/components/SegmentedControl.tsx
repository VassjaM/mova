import { Button } from './Button'

export interface SegmentedControlProps<T extends string> {
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  /** Spoken name of the group, e.g. "Chart value". */
  label: string
}

/** A group of small secondary buttons where one is pressed (spec 07 §14): metric and range pickers. */
export function SegmentedControl<T extends string>({ value, options, onChange, label }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          variant="secondary"
          size="s"
          aria-pressed={value === option.value}
          className={value === option.value ? 'bg-surface-3' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}
