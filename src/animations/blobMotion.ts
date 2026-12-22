/**
 * GSAP builders for blob scenes (spec 16 §6.3). Reusable as they are by the real play scheduler.
 * They only see blob handles (an element and a pose setter), never crew data (privacy guard, §6.3).
 * Our motion runs on the HTML wrapper (`transform`, composited); the library animates the SVG itself.
 */
import type { PlayFace } from '../features/blob/mood'
import { gsap } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'

const play = sequence.blob.play

/** What a scene needs of a blob. `setPose(null)` returns to the data face. */
export interface BlobHandle {
  /** The wrapper (`data-blob-body`), not the SVG. */
  body: HTMLElement
  setPose: (pose: PlayFace | null) => void
}

export type SceneKind = keyof typeof play.scenes

/** `vertical`: a is above b (rows). `horizontal`: a is left of b (the "Also in the crew" line). */
export type Axis = 'vertical' | 'horizontal'

export interface Scene {
  timeline: gsap.core.Timeline
  /** Stops and puts both blobs back (poses and transforms): at once, or with `smooth` gliding home in `duration.fast` (input while the scene is visible). */
  cancel: (smooth?: boolean) => void
}

/** Weighted random scene, uniform for everyone (no data input). */
export function pickScene(random: () => number = Math.random): SceneKind {
  const kinds = Object.keys(play.scenes) as SceneKind[]
  let roll = random() * kinds.reduce((sum, k) => sum + play.scenes[k], 0)
  for (const kind of kinds) {
    roll -= play.scenes[kind]
    if (roll < 0) return kind
  }
  return kinds[0]
}

/**
 * One scene between neighbours a and b: both look at each other (body moves towards the other),
 * one may react, then both return to their data face. Returns null under reduced motion: no scenes then.
 * Call inside useGSAP / contextSafe so unmount kills it.
 */
export function buildScene(kind: SceneKind, a: BlobHandle, b: BlobHandle, axis: Axis, reduced: boolean, reactor: 'a' | 'b' = 'a'): Scene | null {
  if (reduced) return null
  const vertical = axis === 'vertical'
  const tl = gsap.timeline()
  const bodies = [a.body, b.body]
  // The wrapper sits on its bottom edge, so leans and hops pivot like a standing blob
  gsap.set(bodies, { transformOrigin: '50% 100%' })

  // 1. Glance: eyes (vertical only, poses have no sideways look) and the body towards the neighbour
  tl.call(() => {
    a.setPose(vertical ? 'glanceDown' : null)
    b.setPose(vertical ? 'glanceUp' : null)
  }, [], 0)
  const toward = vertical
    ? { yPercent: play.glanceShift, rotation: play.glanceTilt }
    : { xPercent: play.leanShift, rotation: play.lean }
  const towardB = vertical
    ? { yPercent: -play.glanceShift, rotation: -play.glanceTilt }
    : { xPercent: -play.leanShift, rotation: -play.lean }
  tl.to(a.body, { ...toward, duration: duration.base, ease: ease.snappy }, 0)
  tl.to(b.body, { ...towardB, duration: duration.base, ease: ease.snappy }, 0)
  const lookEnd = duration.base + play.glanceHold

  // 2. Reaction (Hello has none)
  const settle = { xPercent: 0, yPercent: 0, rotation: 0 }
  // The reacting blob hops from its glance position and lands in place
  const pop = (blob: BlobHandle, pose: PlayFace, at: number) => {
    tl.call(() => blob.setPose(pose), [], at)
    tl.to(blob.body, { yPercent: play.popY, xPercent: 0, rotation: 0, duration: duration.fast, ease: ease.snappy }, at)
    tl.to(blob.body, { yPercent: 0, duration: duration.slow, ease: ease.bouncy }, at + duration.fast)
  }
  const relax = (blob: BlobHandle, pose: PlayFace, at: number) => {
    tl.call(() => blob.setPose(pose), [], at)
    tl.to(blob.body, { ...settle, duration: duration.base, ease: ease.soft }, at)
  }
  // a and b only fix who looks up or down; either one may be the blob that reacts first (the scheduler flips a coin)
  const [first, second] = reactor === 'a' ? [a, b] : [b, a]
  let end = lookEnd
  if (kind === 'wink') {
    pop(first, 'wink', lookEnd)
    relax(second, 'happy', lookEnd + duration.fast)
    end = lookEnd + play.reactHold
  } else if (kind === 'wow') {
    pop(first, 'wow', lookEnd)
    relax(second, 'happy', lookEnd + play.answerDelay)
    end = lookEnd + play.reactHold
  } else if (kind === 'giggle') {
    const wiggle = (blob: BlobHandle, at: number) => {
      tl.call(() => blob.setPose('happy'), [], at)
      tl.to(blob.body, { yPercent: 0, xPercent: 0, duration: duration.base, ease: ease.soft }, at)
      const steps = play.wiggle.map((rotation) => ({ rotation, duration: play.wiggleStep, ease: ease.soft }))
      tl.to(blob.body, { keyframes: steps }, at)
    }
    wiggle(first, lookEnd)
    wiggle(second, lookEnd + play.giggleStagger)
    end = lookEnd + play.reactHold
  }

  // 3. Back to the data face, the same way they came
  tl.call(() => {
    a.setPose(null)
    b.setPose(null)
  }, [], end)
  tl.to(bodies, { ...settle, duration: duration.slow, ease: ease.soft }, end)
  tl.call(() => void gsap.set(bodies, { clearProps: 'transform' }), [], end + duration.slow)

  const cancel = (smooth = false) => {
    tl.kill()
    a.setPose(null)
    b.setPose(null)
    if (smooth) gsap.to(bodies, { ...settle, duration: duration.fast, ease: ease.snappy, overwrite: true, clearProps: 'transform' })
    else gsap.set(bodies, { clearProps: 'transform' })
  }
  return { timeline: tl, cancel }
}

/**
 * BL8: every running crew blob hops once while "EVERYONE HIT THEIR GOAL" builds, in DOM order with the
 * non-uniform row delays (later blobs reuse the last one). Pose unchanged. Null under reduced motion (the gold line carries it).
 */
export function buildCrewHop(blobs: readonly BlobHandle[], reduced: boolean): Scene | null {
  if (reduced || blobs.length === 0) return null
  const { rowDelays } = sequence.crew
  const bodies = blobs.map((b) => b.body)
  const tl = gsap.timeline()
  gsap.set(bodies, { transformOrigin: '50% 100%' })
  blobs.forEach((blob, i) => {
    const at = rowDelays[Math.min(i, rowDelays.length - 1)] ?? 0
    tl.to(blob.body, { y: sequence.blob.crewHopY, duration: duration.fast, ease: ease.snappy }, at)
    tl.to(blob.body, { y: 0, duration: duration.slow, ease: ease.bouncy, clearProps: 'transform' }, at + duration.fast)
  })
  const cancel = () => {
    tl.kill()
    gsap.set(bodies, { clearProps: 'transform' })
  }
  return { timeline: tl, cancel }
}
