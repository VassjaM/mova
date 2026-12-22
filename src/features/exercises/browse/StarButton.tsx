import { useRef } from 'react'
import { useReducedMotion } from '../../../animations/useReducedMotion'
import { Button } from '../../../components/Button'
import { gsap, useGSAP } from '../../../lib/gsap'
import { duration, ease, sequence } from '../../../lib/motion'

interface IconProps {
  on: boolean
  /** Set by the tap that turns the star on: only then the filled star grows in (never on mount). */
  popRef: { current: boolean }
}

// Filled = favourite, outline = not. The shape differs as well as the colour (no colour-only state)
function StarIcon({ on, popRef }: IconProps) {
  const reduced = useReducedMotion()
  const ref = useRef<SVGSVGElement>(null)

  // V9: opacity + scale from `starFrom` (never from 0); off is an instant swap; reduced motion swaps at once
  useGSAP(
    () => {
      if (!on || !popRef.current) return
      popRef.current = false
      if (reduced || !ref.current) return
      gsap.fromTo(
        ref.current,
        { opacity: 0, scale: sequence.browse.starFrom, transformOrigin: '50% 50%' },
        { opacity: 1, scale: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity,transform' },
      )
    },
    { dependencies: [on, reduced], revertOnUpdate: false },
  )

  return (
    <svg
      ref={ref}
      viewBox="0 0 24 24"
      className="size-full"
      fill={on ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" />
    </svg>
  )
}

interface Props {
  on: boolean
  name: string
  onToggle: (next: boolean) => void
  /** `icon`: 48 px star on browse rows. `chip`: the FAVOURITE button of the detail sheet. */
  variant?: 'icon' | 'chip'
}

/** Star toggle (spec 13 §6.5.2, §6.5.3). Always a button, never gesture-only; chalk, never gold (D4). */
export function StarButton({ on, name, onToggle, variant = 'icon' }: Props) {
  const popRef = useRef(false)
  const toggle = () => {
    popRef.current = !on
    onToggle(!on)
  }

  if (variant === 'chip') {
    return (
      <Button variant="secondary" size="s" aria-pressed={on} className={on ? 'bg-surface-3' : ''} icon={<StarIcon on={on} popRef={popRef} />} onClick={toggle}>
        FAVOURITE
      </Button>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Favourite: ${name}`}
      onClick={toggle}
      className={`pressable grid size-12 shrink-0 place-items-center rounded-full ${on ? 'text-primary' : 'text-text-low'}`}
    >
      <span className="size-5">
        <StarIcon on={on} popRef={popRef} />
      </span>
    </button>
  )
}
