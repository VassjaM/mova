/**
 * Motion of the start page (spec 11 §6): L1/L2 hero entrance, L3 moment reveal with its L4 ring,
 * L6 record and L7 blob pop, and the builders of the L5 hold demo. All values come from
 * motion.ts; every helper has its reduced-motion branch. Plain GSAP only: no MorphSVG,
 * so the signed-out chunk stays light (spec 11 Q6).
 */
import { useEffect, useRef, type RefObject } from 'react'
import { whenSplashLeaving } from '../app/splash'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { setArc } from './arc'
import { useReducedMotion } from './useReducedMotion'

const landing = sequence.landing
const seq = sequence.holdToLog

/** Moments the page reacts to besides the fade (ring value, demo hint). */
export type RevealedMoment = 'ring' | 'hold'

/** Set when the hero entrance starts, so a return visit (back from /login) shows everything at once (L2). */
let heroPlayed = false
/** The first-reveal hint of the hold demo plays once per page load. */
let nudgePlayed = false

export const hasHeroPlayed = (): boolean => heroPlayed
export const hasNudgePlayed = (): boolean => nudgePlayed
export const markNudgePlayed = (): void => {
  nudgePlayed = true
}

/** Arrival order of the 14 crowd blobs: scattered, so it reads as a crowd gathering (L7). */
const CROWD_ORDER = [7, 2, 11, 4, 13, 0, 9, 5, 12, 1, 8, 3, 10, 6]

const delayAt = (delays: readonly number[], index: number): number => delays[Math.min(index, delays.length - 1)] ?? 0

/** Reads a resolved colour token, because GSAP cannot tween var() (same approach as holdToLog). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** L1: brand row, poster lines and the rest come in once per page load, after the splash starts leaving. */
export function useHeroEntrance(scope: RefObject<HTMLElement | null>, returning: boolean): void {
  const reduced = useReducedMotion()
  useGSAP(
    (_context, contextSafe) => {
      const root = scope.current
      // L2: back from /login or a second mount, nothing animates
      if (!root || returning || heroPlayed) return
      const labels = gsap.utils.toArray<HTMLElement>('[data-hero="label"]', root)
      const lines = gsap.utils.toArray<HTMLElement>('[data-hero="line"]', root)
      const rest = gsap.utils.toArray<HTMLElement>('[data-hero="rest"]', root)
      const blobs = gsap.utils.toArray<HTMLElement>('[data-hero-blob]', root)

      gsap.set(labels, { opacity: 0 })
      gsap.set(lines, reduced ? { opacity: 0 } : { yPercent: 100 })
      gsap.set(rest, { opacity: 0, y: reduced ? 0 : landing.enterY })
      gsap.set(blobs, { opacity: 0, scale: reduced ? 1 : landing.blobScale })

      let cancelled = false
      const play = contextSafe!(() => {
        heroPlayed = true
        const fade = { ease: ease.snappy, clearProps: 'opacity,transform' }
        const base = reduced ? duration.fast : duration.base
        gsap.to(labels, { opacity: 1, duration: base, ...fade })
        gsap.to(blobs, {
          opacity: 1,
          scale: 1,
          duration: base,
          delay: (index: number) => (reduced ? 0 : delayAt(landing.blobDelays, index)),
          ...fade,
        })
        gsap.to(lines, {
          ...(reduced ? { opacity: 1 } : { yPercent: 0 }),
          duration: reduced ? duration.fast : duration.slow,
          delay: (index: number) => (reduced ? 0 : landing.linesAfter + delayAt(landing.lineDelays, index)),
          ...fade,
        })
        gsap.to(rest, {
          opacity: 1,
          y: 0,
          duration: base,
          delay: (index: number) => (reduced ? 0 : landing.restAfter + delayAt(landing.restDelays, index)),
          ...fade,
        })
      })
      void whenSplashLeaving().then(() => {
        if (!cancelled) play()
      })
      return () => {
        cancelled = true
      }
    },
    { scope, dependencies: [reduced, returning], revertOnUpdate: true },
  )
}

/**
 * L3: each `[data-reveal]` card (and the closing section) fades up once when it scrolls into view.
 * Moments add their own parts: L4 ring value, L6 gold record, L7 blob pop.
 * `instant` (return visit, no IntersectionObserver) leaves everything visible.
 */
export function useMomentReveal(
  scope: RefObject<HTMLElement | null>,
  options: { instant: boolean; onReveal: (moment: RevealedMoment) => void },
): void {
  const reduced = useReducedMotion()
  const { instant } = options
  const reducedRef = useRef(reduced)
  useEffect(() => {
    reducedRef.current = reduced
  })
  // Latest callback without re-running the observer
  const onReveal = useRef(options.onReveal)
  useEffect(() => {
    onReveal.current = options.onReveal
  })

  useGSAP(
    (_context, contextSafe) => {
      const root = scope.current
      if (!root || instant) return
      const targets = gsap.utils.toArray<HTMLElement>('[data-reveal]', root)
      const blobs = gsap.utils.toArray<HTMLElement>('[data-blob]', root)
      const badge = root.querySelector<HTMLElement>('[data-badge]')

      // Hidden before the first paint, so nothing flashes visible and then hides
      gsap.set(targets, { opacity: 0, y: reduced ? 0 : landing.revealY })
      gsap.set(blobs, { opacity: 0, scale: reduced ? 1 : landing.blobScale })
      // The empty "+" spot fades only (L7)
      gsap.set(root.querySelectorAll('[data-blob="empty"]'), { scale: 1 })
      if (badge) gsap.set(badge, { opacity: 0, scale: reduced ? 1 : landing.badgeScale })

      const extras = (card: HTMLElement, delay: number) => {
        const moment = card.dataset.moment
        const motionOff = reducedRef.current
        if (moment === 'ring' || moment === 'hold') {
          gsap.delayedCall(delay, () => onReveal.current(moment))
        }
        if (moment === 'record') {
          const start = delay + landing.goldAfter
          const cardBadge = card.querySelector<HTMLElement>('[data-badge]')
          const number = card.querySelector<HTMLElement>('[data-gold-number]')
          if (cardBadge) {
            if (motionOff) gsap.set(cardBadge, { scale: 1 })
            gsap.to(cardBadge, {
              opacity: 1,
              scale: 1,
              duration: motionOff ? duration.fast : duration.base,
              delay: start,
              ease: ease.snappy,
              clearProps: 'opacity,transform',
            })
          }
          // The number lands in chalk, then turns gold (mirrors the real PR moment)
          if (number) gsap.to(number, { color: token('--accent'), duration: duration.fast, delay: start, ease: ease.color })
        }
        const cardBlobs = gsap.utils.toArray<HTMLElement>('[data-blob]', card)
        cardBlobs.forEach((blob, index) => {
          if (motionOff) gsap.set(blob, { scale: 1 })
          const crowd = blob.dataset.crowd
          const rank = crowd === undefined ? index : CROWD_ORDER.indexOf(Number(crowd))
          gsap.to(blob, {
            opacity: 1,
            scale: 1,
            duration: motionOff ? duration.fast : duration.base,
            delay: delay + landing.blobsAfter + (motionOff ? 0 : delayAt(landing.blobDelays, rank)),
            ease: ease.snappy,
            clearProps: 'opacity,transform',
          })
        })
      }

      const reveal = contextSafe!((entries: IntersectionObserverEntry[], observer: IntersectionObserver) => {
        const hits = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        hits.forEach((card, index) => {
          observer.unobserve(card)
          const motionOff = reducedRef.current
          // Reduce Motion switched on after the hidden state was set: drop the travel first
          if (motionOff) gsap.set(card, { y: 0 })
          // Several at once (tall screens): non-uniform stagger in DOM order
          const delay = motionOff ? 0 : delayAt(landing.revealDelays, index)
          gsap.to(card, {
            opacity: 1,
            y: 0,
            duration: motionOff ? duration.fast : duration.base,
            delay,
            ease: ease.snappy,
            clearProps: 'opacity,transform',
          })
          extras(card, delay)
        })
      })

      let observer: IntersectionObserver | undefined
      let cancelled = false
      void whenSplashLeaving().then(() => {
        if (cancelled) return
        observer = new IntersectionObserver(reveal, { threshold: 0.2, rootMargin: '0px 0px -10% 0px' })
        targets.forEach((target) => observer!.observe(target))
      })
      return () => {
        cancelled = true
        observer?.disconnect()
      }
    },
    // Reduce Motion is read live (reducedRef), so flipping it never re-hides what was already revealed
    { scope, dependencies: [instant] },
  )
}

// ---- L5: hold demo builders (spec 11 §6.5; geometry and timing of spec 01 §9, no morph) ----

/** Ring starts at 12 o'clock and runs clockwise (viewBox 0 0 112 112). */
export const DEMO_RING_PATH = 'M56,4 A52,52 0 1,1 56,108 A52,52 0 1,1 56,4'
/** The check that fades in at completion. */
export const DEMO_CHECK_PATH = 'M38,57 L51,70 L75,44'

const SQUEEZE = { rest: 1, press: 0.96, hold: 0.92, pop: 1.06 }
const CHECK_START_SCALE = 0.9
const LABEL_BLUR = 'blur(2px)'

export interface DemoParts {
  stage: HTMLElement
  disc: SVGElement
  ring: SVGPathElement
  check: SVGElement
  label: HTMLElement
}

export interface DemoProgress {
  value: number
}

const render = (parts: DemoParts, progress: DemoProgress) => setArc(parts.ring, progress.value)

/** Press and hold: squeeze builds while the ring fills linearly. The ring fill stays under reduced motion. */
export function buildDemoPress(
  parts: DemoParts,
  progress: DemoProgress,
  opts: { reduced: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, onComplete } = opts
  const tl = gsap.timeline()
  tl.to(parts.disc, { fill: token('--surface-3'), duration: reduced ? duration.fast : duration.press, ease: ease.snappy }, 0)
  if (!reduced) {
    tl.to(parts.stage, { scale: SQUEEZE.press, duration: duration.press, ease: ease.snappy }, 0)
    tl.to(
      parts.stage,
      { scale: SQUEEZE.hold, duration: Math.max((1 - progress.value) * duration.hold - duration.press, 0), ease: ease.linear },
      duration.press,
    )
  }
  tl.to(
    progress,
    {
      value: 1,
      duration: (1 - progress.value) * duration.hold,
      ease: ease.linear,
      onUpdate: () => render(parts, progress),
      onComplete,
    },
    0,
  )
  return tl
}

/** Early release: ring, scale and disc snap back. Reduced: ring and colour only. */
export function buildDemoRelease(
  parts: DemoParts,
  progress: DemoProgress,
  opts: { reduced: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, onComplete } = opts
  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set([parts.disc, parts.stage], { clearProps: 'fill,transform' })
      onComplete()
    },
  })
  if (reduced) {
    // The fill is information: it draws back over `fast` instead of jumping
    tl.to(progress, { value: 0, duration: duration.fast, ease: ease.snappy, onUpdate: () => render(parts, progress) }, 0)
  } else {
    tl.to(progress, { value: 0, duration: seq.release, ease: ease.snappy, onUpdate: () => render(parts, progress) }, 0)
    tl.to(parts.stage, { scale: SQUEEZE.rest, duration: seq.release, ease: ease.snappy }, 0)
  }
  tl.to(parts.disc, { fill: token('--surface-2'), duration: duration.fast, ease: ease.snappy }, 0)
  return tl
}

/** Keyboard / assistive tech: the ring fills fast, then the completion plays. */
export function buildDemoFill(parts: DemoParts, progress: DemoProgress, onFilled: () => void): gsap.core.Tween {
  return gsap.to(progress, {
    value: 1,
    duration: duration.fast,
    ease: ease.snappy,
    onUpdate: () => render(parts, progress),
    onComplete: onFilled,
  })
}

/** Completion: chalk flood and a check fading in (never gold). Reduced: colour and opacity only. */
export function buildDemoComplete(parts: DemoParts, opts: { reduced: boolean }): gsap.core.Timeline {
  const tl = gsap.timeline()
  const flood = token('--primary')
  tl.to(parts.disc, { fill: flood, duration: duration.fast, ease: ease.snappy }, 0)
  if (opts.reduced) {
    tl.to([parts.ring, parts.label], { opacity: 0, duration: duration.fast, ease: ease.snappy }, 0)
    tl.to(parts.check, { opacity: 1, duration: duration.fast, ease: ease.snappy }, 0)
    return tl
  }
  tl.to(parts.label, { opacity: 0, filter: LABEL_BLUR, scale: 0.9, duration: seq.labelOut, ease: ease.snappy }, 0)
  tl.to(parts.ring, { opacity: 0, duration: seq.labelOut, ease: ease.snappy }, 0)
  tl.fromTo(
    parts.check,
    { opacity: 0, scale: CHECK_START_SCALE },
    { opacity: 1, scale: 1, transformOrigin: '50% 50%', duration: duration.base, ease: ease.snappy },
    0,
  )
  // Pop up, then settle with a little overshoot
  tl.to(parts.stage, { scale: SQUEEZE.pop, duration: seq.pop, ease: ease.snappy }, 0)
  tl.to(parts.stage, { scale: SQUEEZE.rest, duration: seq.settle, ease: ease.bouncy }, seq.pop)
  return tl
}

/** Back to idle after the check has been shown for `demoReset` seconds. */
export function buildDemoReset(
  parts: DemoParts,
  progress: DemoProgress,
  opts: { reduced: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, onComplete } = opts
  const tl = gsap.timeline({
    delay: landing.demoReset,
    onComplete: () => {
      // Rebuild the ring while nothing is visible, then let the CSS classes take over
      progress.value = 0
      render(parts, progress)
      gsap.set(parts.ring, { clearProps: 'opacity' })
      gsap.set([parts.check, parts.label, parts.disc, parts.stage], { clearProps: 'all' })
      onComplete()
    },
  })
  tl.to(parts.check, { opacity: 0, duration: duration.fast, ease: ease.snappy }, 0)
  tl.to(
    parts.disc,
    { fill: token('--surface-2'), duration: reduced ? duration.fast : duration.base, ease: reduced ? ease.snappy : ease.soft },
    0,
  )
  tl.to(parts.label, { opacity: 1, filter: 'blur(0px)', scale: 1, duration: duration.fast, ease: ease.snappy }, seq.labelInDelay)
  return tl
}

/** First-reveal hint: the ring draws a little way and back, once. Not played under reduced motion. */
export function buildDemoNudge(parts: DemoParts, progress: DemoProgress): gsap.core.Timeline {
  const tl = gsap.timeline()
  tl.to(progress, { value: landing.nudge, duration: duration.fast, ease: ease.snappy, onUpdate: () => render(parts, progress) })
  tl.to(progress, { value: 0, duration: seq.release, ease: ease.snappy, onUpdate: () => render(parts, progress) })
  return tl
}
