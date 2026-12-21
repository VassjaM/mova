import { useRef, type ReactNode } from 'react'
import { setArc } from '../animations/arc'
import { useReducedMotion } from '../animations/useReducedMotion'
import { gsap, useGSAP } from '../lib/gsap'
import { whenSplashLeaving } from '../app/splash'
import { duration, ease, sequence } from '../lib/motion'

type RingSize = 's' | 'm' | 'l'

const geometry: Record<RingSize, { diameter: number; stroke: number; label: string }> = {
  s: { diameter: 40, stroke: 4, label: '' },
  m: { diameter: 120, stroke: 10, label: 'type-display-m' },
  l: { diameter: 220, stroke: 16, label: 'type-display-l' },
}

export interface ProgressRingProps {
  /** 0-1+. Values above 1 draw a full ring; the label shows the real value. */
  value: number
  size?: RingSize
  /** Chalk by default; gold only once a goal is reached (spec 01 §3.2.2). */
  tone?: 'primary' | 'accent'
  /** Center slot. Defaults to the percentage for m and l. */
  children?: ReactNode
  /** Spoken description, e.g. "2 of 3 workouts this week". */
  valueText?: string
  /** Draw at once, no tween (e.g. the panel is off screen). */
  snap?: boolean
}

export function ProgressRing({
  value,
  size = 'm',
  tone = 'primary',
  children,
  valueText,
  snap = false,
}: ProgressRingProps) {
  const { diameter, stroke, label } = geometry[size]
  const radius = (diameter - stroke) / 2
  const center = diameter / 2
  const arcRef = useRef<SVGCircleElement>(null)
  const shown = useRef<{ f: number } | null>(null)
  // Newest run wins: a delayed mount draw must not overwrite a value that arrived later
  const runId = useRef(0)
  const reduced = useReducedMotion()
  const target = Math.min(Math.max(value, 0), 1)

  useGSAP(
    () => {
      const arc = arcRef.current
      if (!arc) return
      const isMount = shown.current === null
      const state = (shown.current ??= { f: 0 })
      const render = () => setArc(arc, state.f)
      // Cleanup on unmount (and StrictMode's dev remount): the next mount plays the mount draw again
      const thisRun = ++runId.current
      let cancelled = false
      const forget = () => {
        cancelled = true
        shown.current = null
      }

      gsap.killTweensOf(state)
      if (reduced || snap) {
        // Reduced or snap: draw instantly, no travel
        state.f = target
        render()
        return forget
      }
      if (isMount) render()
      const draw = () => {
        // An unmount before the splash leaves must not tween a dead node
        if (cancelled || runId.current !== thisRun) return
        gsap.to(state, {
          f: target,
          duration: isMount ? duration.emphasis : duration.slow,
          delay: isMount ? sequence.ring.mountDelay : 0,
          ease: ease.snappy,
          onUpdate: render,
        })
      }
      // The mount draw waits for the launch splash so it plays in view (spec 04 §7)
      if (isMount) void whenSplashLeaving().then(draw)
      else draw()
      return forget
    },
    { dependencies: [target, reduced, snap], revertOnUpdate: false },
  )

  const centerContent = children ?? (size === 's' ? null : `${Math.round(value * 100)}%`)

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.min(Math.round(value * 100), 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={valueText ?? `${Math.round(value * 100)}%`}
      className="relative inline-grid place-items-center"
      style={{ width: diameter, height: diameter }}
    >
      {/* Rotated so the arc starts at 12 o'clock and runs clockwise */}
      <svg width={diameter} height={diameter} className="-rotate-90" aria-hidden="true">
        <circle cx={center} cy={center} r={radius} fill="none" strokeWidth={stroke} className="stroke-surface-3" />
        <circle
          ref={arcRef}
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={`transition-colors ${tone === 'accent' ? 'stroke-accent' : 'stroke-primary-text'}`}
          style={{ visibility: 'hidden' }}
        />
      </svg>
      {centerContent ? (
        <div className={`${label} absolute inset-0 grid place-items-center text-text-hi`}>{centerContent}</div>
      ) : null}
    </div>
  )
}
