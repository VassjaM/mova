import { useRef } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { gsap, useGSAP } from '../lib/gsap'
import { haptics } from '../lib/haptics'
import { duration, ease, sequence } from '../lib/motion'

export interface SetChipProps {
  /** Text inside the chip, e.g. "1 · 80 × 8". */
  text: string
  /** Spoken name, e.g. "Set 1, 80 kilograms, 8 reps. Edit." */
  label: string
  /** The set being edited: surface-3 and a chalk ring. */
  selected?: boolean
  disabled?: boolean
  /** Animate in on mount (F10): only for a set that was just logged. */
  enter?: boolean
  /** This set holds the workout's record: gold chip (spec 07 §4.5, R1). Gold only on the chip, never on the hold button. */
  record?: boolean
  onClick: () => void
}

/** A logged set as a chip (spec 06 §4.4.1). Tapping it edits the set. */
export function SetChip({ text, label, selected = false, disabled = false, enter = false, record = false, onClick }: SetChipProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      const el = ref.current
      if (!el || !enter) return
      // F10: opacity + scale from the left edge; opacity only with reduced motion
      if (reduced) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
      else
        gsap.fromTo(
          el,
          { opacity: 0, scale: sequence.focus.chipScale, transformOrigin: 'left center' },
          { opacity: 1, scale: 1, duration: duration.base, ease: ease.snappy, clearProps: 'transform' },
        )
    },
    { dependencies: [], scope: ref },
  )

  // R1: a chip that just became the record pops once, after the hold's check has finished
  const wasRecord = useRef(record)
  useGSAP(
    () => {
      const el = ref.current
      const becameRecord = record && !wasRecord.current
      const appearedGold = record && enter
      wasRecord.current = record
      if (!el || (!becameRecord && !appearedGold)) return
      const wait = enter ? sequence.focus.checkHold : 0
      if (reduced) {
        haptics.success()
        return // color swap only, the F10 opacity enter already ran
      }
      // The haptic sits in the timeline so feel and sight land together
      gsap
        .timeline({ delay: wait })
        .call(() => haptics.success(), [], 0)
        .to(el, { scale: sequence.progress.ringPulse, duration: duration.fast, ease: ease.snappy })
        .to(el, { scale: 1, duration: duration.base - duration.fast, ease: ease.bouncy, clearProps: 'transform' })
    },
    { dependencies: [record], scope: ref, revertOnUpdate: false },
  )

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick()
      }}
      className={[
        'type-button tabular relative h-10 shrink-0 select-none rounded-s px-4 whitespace-nowrap',
        "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
        'transition-colors',
        record ? 'border border-accent bg-accent-20 text-accent' : selected ? 'bg-surface-3 text-text-hi' : 'bg-surface-2 text-text-hi',
        selected ? 'outline-2 outline-offset-0 outline-primary-text' : '',
      ].join(' ')}
    >
      {text}
    </button>
  )
}
