import { useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { nextIndex, type FormOption } from './exerciseFormLogic'

interface Props<T extends string> {
  /** Visible section label; it is also the accessible name of the group. */
  label: string
  options: readonly FormOption<T>[]
  value: T
  onChange: (value: T) => void
  /** 2 per row with a description line, or 3 per row with a centred label only. */
  layout: 'two' | 'three'
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" className="fill-primary" />
      <path d="M4.75 8.25l2.25 2.25 4.25-4.75" fill="none" className="stroke-primary-ink" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Radio group of tiles (spec 18 §6.4.1): roving tabindex, arrows move and select, Space / Enter select.
 * Selected = lighter surface + inset chalk border + a check shape, so it never relies on colour alone.
 */
export function RadioTiles<T extends string>({ label, options, value, onChange, layout }: Props<T>) {
  const labelId = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const selected = Math.max(0, options.findIndex((o) => o.value === value))

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const next = nextIndex(event.key, index, options.length)
    if (next === null) return
    event.preventDefault()
    refs.current[next]?.focus()
    onChange(options[next].value)
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 id={labelId} className="type-label text-text-mid">
        {label}
      </h3>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        // Three-per-row falls back to as many 6.5 rem tiles as fit at very large text (spec 18 §6.4.1)
        className={layout === 'two' ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2'}
      >
        {options.map((option, index) => {
          const on = index === selected
          return (
            <button
              key={option.value}
              ref={(el) => {
                refs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={option.ariaLabel}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => onKeyDown(e, index)}
              style={{ '--press-scale': 0.98 } as CSSProperties}
              className={`pressable relative flex min-h-12 min-w-0 items-center gap-2 rounded-m px-3 py-2 text-left ${on ? 'bg-surface-3' : 'bg-surface-2'} ${layout === 'three' ? 'justify-center text-center' : 'justify-between'}`}
            >
              {/* The 2 px inset border is its own layer so only border-color animates (spec 18 A3) */}
              <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-m border-2 transition-colors ${on ? 'border-primary-text' : 'border-transparent'}`} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="type-label text-text-hi">{option.label}</span>
                {option.hint ? <span className="type-body-s text-text-low">{option.hint}</span> : null}
              </span>
              <span
                className={`flex-none transition-[opacity,transform] duration-(--dur-fast) ease-snappy motion-reduce:transition-none ${on ? 'scale-100 opacity-100' : 'scale-90 opacity-0'} ${layout === 'three' ? 'absolute right-1.5 top-1.5' : ''}`}
              >
                <Check />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
