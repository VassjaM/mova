import { useRef } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { formatNumber } from '../lib/format'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease } from '../lib/motion'

const ROLL_DISTANCE = 40 // % of the slot height, see spec 01 §8.4

interface RollingNumberProps {
  value: number
  /** Display text of a value, e.g. "0:45". Non-digit characters sit in their own slot and do not roll. */
  format?: (value: number) => string
  className?: string
  /** Change at once, no roll (e.g. the panel is off screen). */
  snap?: boolean
}

interface Slot {
  key: string
  char: string
}

/** Running rolls per slot, so a new change can finish the old one first. */
const rolls = new WeakMap<HTMLElement, gsap.core.Timeline>()

/**
 * Slots are keyed by their place relative to the decimal point (i0 = units, i1 = tens,
 * f0 = first decimal, "dot"), not by position from the right. Weight steps of 2.5 change
 * the string length on every tap, and this keeps each digit on its own place value:
 * 82.5 -> 85 rolls the units digit and simply drops ".5".
 */
function slotsOf(text: string): Slot[] {
  const [whole, fraction] = text.split('.')
  const slots: Slot[] = [...whole].map((char, index) => ({ key: `i${whole.length - 1 - index}`, char }))
  if (fraction !== undefined) {
    slots.push({ key: 'dot', char: '.' })
    slots.push(...[...fraction].map((char, index) => ({ key: `f${index}`, char })))
  }
  return slots
}

/**
 * Number whose changed digits roll. Each digit sits in a fixed slot (exactly 1ch wide),
 * so nothing shifts sideways while rolling.
 */
export function RollingNumber({ value, format, className = '', snap = false }: RollingNumberProps) {
  const text = format ? format(value) : formatNumber(value)
  const rootRef = useRef<HTMLSpanElement>(null)
  const previous = useRef({ text, value })
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      const root = rootRef.current
      const { text: oldText, value: oldValue } = previous.current
      previous.current = { text, value }
      if (!root || oldText === text) return

      // Interrupt: finish any running roll first so rapid taps never lag behind
      root.querySelectorAll<HTMLElement>('[data-slot]').forEach((slot) => rolls.get(slot)?.progress(1))
      if (reduced || snap) return

      const oldChars = new Map(slotsOf(oldText).map(({ key, char }) => [key, char]))
      // Moving up when the value grows, down when it shrinks
      const dir = value > oldValue ? 1 : -1

      root.querySelectorAll<HTMLElement>('[data-slot]').forEach((slot) => {
        const oldChar = oldChars.get(slot.dataset.slot ?? '')
        const newChar = slot.dataset.char ?? ''
        if (!oldChar || oldChar === newChar || !/\d/.test(oldChar) || !/\d/.test(newChar)) return

        const current = slot.querySelector<HTMLElement>('[data-current]')
        if (!current) return
        const ghost = document.createElement('span')
        ghost.textContent = oldChar
        ghost.setAttribute('aria-hidden', 'true')
        // Same vertical padding as the slot, so the old digit does not jump before it rolls
        ghost.className = 'absolute inset-0 py-[0.06em] text-center'
        slot.appendChild(ghost)

        const roll = gsap
          .timeline({
            defaults: { duration: duration.fast, ease: ease.snappy },
            onComplete: () => {
              ghost.remove()
              gsap.set(current, { clearProps: 'transform,opacity' })
              rolls.delete(slot)
            },
          })
          .fromTo(current, { yPercent: ROLL_DISTANCE * dir, opacity: 0 }, { yPercent: 0, opacity: 1 }, 0)
          .to(ghost, { yPercent: -ROLL_DISTANCE * dir, opacity: 0 }, 0)
        rolls.set(slot, roll)
      })
    },
    { dependencies: [text, reduced, snap], scope: rootRef, revertOnUpdate: false },
  )

  return (
    <span ref={rootRef} className={`tabular inline-flex ${className}`} aria-label={text} role="img">
      {slotsOf(text).map(({ key, char }) => (
        <span
          key={key}
          data-slot={key}
          data-char={char}
          aria-hidden="true"
          // Vertical padding keeps round digit overshoot inside the clip
          className="relative inline-block overflow-clip py-[0.06em] -my-[0.06em]"
          style={/\d/.test(char) ? { width: '1ch', textAlign: 'center' } : undefined}
        >
          <span data-current className="inline-block">
            {char}
          </span>
        </span>
      ))}
    </span>
  )
}
