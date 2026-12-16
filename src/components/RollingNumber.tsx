import { useRef } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { formatNumber } from '../lib/format'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease } from '../lib/motion'

const ROLL_DISTANCE = 40 // % of the slot height, see spec 01 §8.4

interface RollingNumberProps {
  value: number
  className?: string
}

type SlotElement = HTMLSpanElement & { _roll?: gsap.core.Timeline }

/**
 * Number whose changed digits roll. Each character sits in a fixed slot (digits are
 * exactly 1ch wide), so nothing shifts sideways while rolling. Slots are keyed from the
 * right, so aligned digits keep their DOM node when the length changes.
 */
export function RollingNumber({ value, className = '' }: RollingNumberProps) {
  const text = formatNumber(value)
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
      root.querySelectorAll<SlotElement>('[data-slot]').forEach((slot) => slot._roll?.progress(1))
      if (reduced) return

      // Moving up when the value grows, down when it shrinks
      const dir = value > oldValue ? 1 : -1
      root.querySelectorAll<SlotElement>('[data-slot]').forEach((slot) => {
        const fromRight = Number(slot.dataset.slot)
        const oldChar = oldText[oldText.length - 1 - fromRight]
        const newChar = text[text.length - 1 - fromRight]
        if (!oldChar || !newChar || oldChar === newChar) return
        if (!/\d/.test(oldChar) || !/\d/.test(newChar)) return

        const current = slot.querySelector<HTMLElement>('[data-current]')
        if (!current) return
        const ghost = document.createElement('span')
        ghost.textContent = oldChar
        ghost.setAttribute('aria-hidden', 'true')
        ghost.className = 'absolute inset-0 text-center'
        slot.appendChild(ghost)

        slot._roll = gsap
          .timeline({
            defaults: { duration: duration.fast, ease: ease.snappy },
            onComplete: () => {
              ghost.remove()
              gsap.set(current, { clearProps: 'transform,opacity' })
              slot._roll = undefined
            },
          })
          .fromTo(current, { yPercent: ROLL_DISTANCE * dir, opacity: 0 }, { yPercent: 0, opacity: 1 }, 0)
          .to(ghost, { yPercent: -ROLL_DISTANCE * dir, opacity: 0 }, 0)
      })
    },
    { dependencies: [text, reduced], scope: rootRef, revertOnUpdate: false },
  )

  const chars = [...text]
  return (
    <span ref={rootRef} className={`tabular inline-flex ${className}`} aria-label={text} role="img">
      {chars.map((char, index) => {
        const fromRight = chars.length - 1 - index
        const isDigit = /\d/.test(char)
        return (
          <span
            key={fromRight}
            data-slot={fromRight}
            aria-hidden="true"
            // Vertical padding keeps round digit overshoot inside the clip
            className="relative inline-block overflow-clip py-[0.06em] -my-[0.06em]"
            style={isDigit ? { width: '1ch', textAlign: 'center' } : undefined}
          >
            <span data-current className="inline-block">
              {char}
            </span>
          </span>
        )
      })}
    </span>
  )
}
