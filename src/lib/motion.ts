/**
 * MOVA motion tokens (PLAN.md §10.1, spec 01 §7).
 * Durations are in seconds (GSAP). The CSS twins live in tokens.css (--dur-*, ms)
 * and must stay identical – /dev/ui checks them against each other.
 */
import { CustomEase, gsap } from './gsap'

export const duration = {
  press: 0.1, // press-in feedback
  fast: 0.16, // release, small fades, color changes, digit roll
  base: 0.24, // state changes, crossfades
  slow: 0.4, // sheet enter, page transitions
  exit: 0.28, // sheet/page exit (faster than enter)
  emphasis: 0.6, // signature moments
  hold: 0.7, // hold-to-log
  stagger: 0.04, // between items of a group entrance
} as const

/** Cubic-bezier control points, identical to the --ease-* vars in tokens.css. */
export const bezier = {
  snappy: '0.23,1,0.32,1', // default: enter, press, release
  soft: '0.65,0,0.35,1', // on-screen morph between two states
  bouncy: '0.34,1.56,0.64,1', // settle with overshoot, never on frequent UI
  drawer: '0.32,0.72,0,1', // sheets, iOS-like
} as const

// Create each named ease once so components can write `ease: 'snappy'`
for (const [name, curve] of Object.entries(bezier)) {
  CustomEase.create(name, curve)
}

export const ease = {
  snappy: 'snappy',
  soft: 'soft',
  bouncy: 'bouncy',
  drawer: 'drawer',
  /** Progress = time (hold fill, timers). */
  linear: 'none',
} as const

/** Slow-mo for frame-level review in /dev/ui (GSAP only). */
export function setTimeScale(scale: number): void {
  gsap.globalTimeline.timeScale(scale)
}

/** True when the user asked the OS for less motion – every animation needs a reduced fallback. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
