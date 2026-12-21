/**
 * Timeline builders for the hold-to-log button (spec 01 §9.4, §9.8).
 * Progress lives in a plain `{ value }` object so every phase (hold, release,
 * re-press) continues from the current fill instead of restarting.
 */
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin'
import { gsap } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { clearArc, setArc } from './arc'

// Only the hold button morphs the ring into a check: registered here, not in lib/gsap (spec 10 §3.3 step 1)
gsap.registerPlugin(MorphSVGPlugin)

const seq = sequence.holdToLog

/** Ring starts at 12 o'clock and runs clockwise (viewBox 0 0 112 112). */
export const RING_PATH = 'M56,4 A52,52 0 1,1 56,108 A52,52 0 1,1 56,4'
/** Target shape of the ring-to-check morph. */
export const CHECK_PATH = 'M38,57 L51,70 L75,44'

const SQUEEZE = { rest: 1, press: 0.96, hold: 0.92, pop: 1.06 }
const RING_STROKE = { ring: 4, check: 7 }
const TAP_NUDGE = 0.15

export interface HoldParts {
  /** Scaled wrapper around disc, ring and label. */
  stage: HTMLElement
  disc: SVGElement
  ring: SVGPathElement
  /** Static check used by the reduced-motion crossfade. */
  check: SVGElement
  label: HTMLElement
}

export interface Progress {
  value: number
}

/**
 * Reads a resolved color token so GSAP can tween it (GSAP cannot tween var()).
 * Only tokens that resolve to a plain color work; GSAP cannot tween color-mix().
 */
function token(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (import.meta.env.DEV && value.startsWith('color-mix')) {
    console.warn(`holdToLog: ${name} is a color-mix(), GSAP cannot tween it`)
  }
  return value
}

function renderRing(parts: HoldParts, progress: Progress): void {
  setArc(parts.ring, progress.value)
}

/** Press and hold: squeeze builds tension while the ring fills linearly. */
export function buildPress(
  parts: HoldParts,
  progress: Progress,
  opts: { reduced: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, onComplete } = opts
  const tl = gsap.timeline()

  // Disc darkens one surface step; the only press feedback under reduced motion
  tl.to(parts.disc, { fill: token('--surface-3'), duration: reduced ? duration.fast : duration.press, ease: ease.snappy }, 0)

  if (!reduced) {
    tl.to(parts.stage, { scale: SQUEEZE.press, duration: duration.press, ease: ease.snappy }, 0)
    tl.to(
      parts.stage,
      {
        scale: SQUEEZE.hold,
        // Ends together with the fill, also when re-pressing from partial progress
        duration: Math.max((1 - progress.value) * duration.hold - duration.press, 0),
        ease: ease.linear,
      },
      duration.press,
    )
  }

  // The ring is the time indicator, so it fills even under reduced motion
  tl.to(
    progress,
    {
      value: 1,
      duration: (1 - progress.value) * duration.hold,
      ease: ease.linear,
      onUpdate: () => renderRing(parts, progress),
      onComplete,
    },
    0,
  )
  return tl
}

/** Tap mode: press feedback only, completion happens on release. */
export function buildTapPress(parts: HoldParts, reduced: boolean): gsap.core.Timeline {
  const tl = gsap.timeline()
  tl.to(parts.disc, { fill: token('--surface-3'), duration: reduced ? duration.fast : duration.press, ease: ease.snappy }, 0)
  if (!reduced) {
    tl.to(parts.stage, { scale: SQUEEZE.press, duration: duration.press, ease: ease.snappy }, 0)
  }
  return tl
}

/** Release or cancel before 100%: snap back fast, or nudge when it was only a tap. */
export function buildRelease(
  parts: HoldParts,
  progress: Progress,
  opts: { reduced: boolean; tap: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, tap, onComplete } = opts
  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set([parts.disc, parts.stage], { clearProps: 'fill,transform' })
      onComplete()
    },
  })

  if (reduced) {
    // Ring and disc reset instantly
    progress.value = 0
    renderRing(parts, progress)
    tl.to(parts.disc, { fill: token('--surface-2'), duration: duration.fast, ease: ease.snappy }, 0)
    return tl
  }

  if (tap) {
    // Small nudge: draw to 15%, then back. Not a shake, a tap is not an error
    tl.to(progress, { value: TAP_NUDGE, duration: duration.fast, ease: ease.snappy, onUpdate: () => renderRing(parts, progress) }, 0)
    tl.to(progress, { value: 0, duration: seq.release, ease: ease.snappy, onUpdate: () => renderRing(parts, progress) })
  } else {
    tl.to(progress, { value: 0, duration: seq.release, ease: ease.snappy, onUpdate: () => renderRing(parts, progress) }, 0)
  }
  tl.to(parts.stage, { scale: SQUEEZE.rest, duration: seq.release, ease: ease.snappy }, 0)
  tl.to(parts.disc, { fill: token('--surface-2'), duration: duration.fast, ease: ease.snappy }, 0)
  return tl
}

/** Keyboard / assistive tech: the ring fills fast, then the normal completion plays. */
export function buildKeyboardFill(
  parts: HoldParts,
  progress: Progress,
  onFilled: () => void,
): gsap.core.Tween {
  return gsap.to(progress, {
    value: 1,
    duration: duration.fast,
    ease: ease.snappy,
    onUpdate: () => renderRing(parts, progress),
    onComplete: onFilled,
  })
}

/** Completion: chalk flood plus ring-to-check morph (≈500ms), or a plain crossfade when reduced. */
export function buildComplete(parts: HoldParts, opts: { reduced: boolean }): gsap.core.Timeline {
  const tl = gsap.timeline()
  const flood = token('--primary')

  if (opts.reduced) {
    // No morph, scale or blur: crossfade ring and label out, static check in
    tl.to(parts.disc, { fill: flood, duration: duration.fast, ease: ease.snappy }, 0)
    tl.to([parts.ring, parts.label], { opacity: 0, duration: duration.fast, ease: ease.snappy }, 0)
    tl.to(parts.check, { opacity: 1, duration: duration.fast, ease: ease.snappy }, 0)
    return tl
  }

  // Make sure the ring is visible and full (tap mode never drew it), then drop the dash
  // so the morph is not clipped by a stale dasharray
  setArc(parts.ring, 1)
  clearArc(parts.ring)

  tl.to(parts.label, { opacity: 0, filter: 'blur(2px)', scale: 0.9, duration: seq.labelOut, ease: ease.snappy }, 0)
  tl.to(parts.disc, { fill: flood, duration: duration.fast, ease: ease.snappy }, 0)
  tl.to(
    parts.ring,
    {
      morphSVG: { shape: CHECK_PATH },
      stroke: token('--primary-ink'),
      strokeWidth: RING_STROKE.check,
      duration: seq.morph,
      ease: ease.snappy,
    },
    0,
  )
  // Pop up, then settle with a little overshoot
  tl.to(parts.stage, { scale: SQUEEZE.pop, duration: seq.pop, ease: ease.snappy }, 0)
  tl.to(parts.stage, { scale: SQUEEZE.rest, duration: seq.settle, ease: ease.bouncy }, seq.pop)
  return tl
}

/** Back to idle after `done`: check fades, disc softens, ring is rebuilt while invisible. */
export function buildReset(
  parts: HoldParts,
  progress: Progress,
  opts: { reduced: boolean; onComplete: () => void },
): gsap.core.Timeline {
  const { reduced, onComplete } = opts
  const tl = gsap.timeline({
    onComplete: () => {
      // Rebuild the ring shape while nothing is visible, then let the CSS classes take over
      gsap.set(parts.ring, { attr: { d: RING_PATH }, clearProps: 'stroke,strokeWidth,opacity' })
      progress.value = 0
      renderRing(parts, progress)
      gsap.set([parts.check, parts.label, parts.disc, parts.stage], { clearProps: 'all' })
      onComplete()
    },
  })

  tl.to([parts.ring, parts.check], { opacity: 0, duration: duration.fast, ease: ease.snappy }, 0)
  tl.to(
    parts.disc,
    reduced
      ? { fill: token('--surface-2'), duration: duration.fast, ease: ease.snappy }
      : { fill: token('--surface-2'), duration: duration.base, ease: ease.soft },
    0,
  )
  tl.to(parts.label, { opacity: 1, filter: 'blur(0px)', scale: 1, duration: duration.fast, ease: ease.snappy }, seq.labelInDelay)
  return tl
}
