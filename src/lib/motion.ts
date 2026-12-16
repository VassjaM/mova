/**
 * MOVA motion tokens (PLAN.md §10.1).
 * All durations (seconds, as GSAP expects) and easings live here.
 * Values are placeholders – TODO(spec): final values after the design phase.
 */
export const duration = {
  fast: 0.15,
  base: 0.3,
  slow: 0.5,
  emphasis: 0.8,
} as const

export const ease = {
  snappy: 'power3.out',
  soft: 'power2.inOut',
  bouncy: 'back.out(1.7)',
} as const

/** True when the user asked the OS for less motion – every animation needs a reduced fallback. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
