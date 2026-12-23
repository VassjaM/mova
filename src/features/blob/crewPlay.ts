/**
 * Crew play scheduler (spec 16 §6.3) and the BL8 hop.
 *
 * PRIVACY GUARD (binding): this file receives only blob handles (an element, a pose setter,
 * "am I running") and an opaque list key. It never sees rows, names, tags, sharing flags or moods,
 * and it imports no crew types. It behaves the same for every blob: your own row, friends, NEW,
 * taking-a-break, private and names-only members cannot be told apart here. It never picks sleepy
 * (the scene builders only use glances, happy, wink, wow) and every scene ends on the data face.
 * Randomness is `Math.random()` only, never seeded by names or data. Keep it that way.
 */
// Types only, so this file loads under node's test runner; the real builders and timings are injected by useCrewPlay.ts
import type { Axis, BlobHandle, Scene, SceneKind } from '../../animations/blobMotion'

/** What a crew blob hands over. `list` is an opaque key: blobs are neighbours only inside the same list. */
export interface PlayBlob extends BlobHandle {
  list: string
  isRunning: () => boolean
}

/** What a blob sees of the group: register itself and report when its running state changed. */
export interface CrewPlay {
  register: (blob: PlayBlob) => () => void
  changed: () => void
}

export interface CrewPlayController extends CrewPlay {
  /** Starts listening for input and scheduling (mount). Safe to call again after `detach`. */
  attach: () => void
  /** BL8: cancels any scene, then every running blob hops once, in DOM order. */
  hop: () => void
  /** Stops scenes, hop, timers and listeners (unmount). */
  detach: () => void
}

/** A running scene or hop, as far as the scheduler cares. */
export interface ActiveScene {
  /** `smooth`: glide back instead of snapping (a scroll or tap during a visible scene). */
  cancel: (smooth?: boolean) => void
  /** Called once when it has played to the end. */
  onDone: (done: () => void) => void
}

/** Timings in seconds (`sequence.blob.play`). */
export interface PlayTiming {
  firstDelay: readonly [number, number]
  gap: readonly [number, number]
  quietAfterInput: number
}

export interface CrewPlayDeps {
  timing: PlayTiming
  /** Scene and hop builders; the caller wraps them so tweens die with the component. */
  buildScene: (kind: SceneKind, a: BlobHandle, b: BlobHandle, axis: Axis, reactor: 'a' | 'b') => ActiveScene | null
  buildHop: (blobs: readonly BlobHandle[]) => ActiveScene | null
  /** Picks the scene kind by weight. */
  pickKind: (random: () => number) => SceneKind
  random?: () => number
  /** Milliseconds. */
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
  /** DOM order of two blobs. */
  compare?: (a: BlobHandle, b: BlobHandle) => number
  /** Where a blob is on screen: viewport centre and rendered width. */
  measure?: (blob: BlobHandle) => { x: number; y: number; size: number }
  /** Input that should keep scenes away for a moment (tap, scroll, swipe). Returns a remover. */
  listenInput?: (onInput: () => void) => () => void
}

// ---------- pure rules (unit-tested) ----------

/**
 * One blob in DOM order: its list, whether it runs, where its centre is on screen and how wide it is.
 * Positions are what the user sees anyway; no crew data is involved (spec 15 §5.4.2 N1).
 */
export interface PairCandidate {
  list: string
  running: boolean
  x: number
  y: number
  size: number
}

/**
 * The nearest blob of the same list to the left, right, above and below (spec 15 N2, N3). A row neighbour
 * has its centre within half a blob height of this one, a column neighbour within half a blob width. Every
 * registered blob counts here, running or not, so a paused blob in between blocks the pair (N4). Never diagonal (N7).
 */
function nearestNeighbours(blobs: readonly PairCandidate[], i: number): number[] {
  const me = blobs[i]
  const reach = me.size / 2
  // index and distance of the nearest blob per direction
  const best: Record<'left' | 'right' | 'up' | 'down', { at: number; dist: number }> = {
    left: { at: -1, dist: Infinity },
    right: { at: -1, dist: Infinity },
    up: { at: -1, dist: Infinity },
    down: { at: -1, dist: Infinity },
  }
  const offer = (direction: keyof typeof best, at: number, dist: number) => {
    if (dist < best[direction].dist) best[direction] = { at, dist }
  }
  blobs.forEach((other, j) => {
    if (j === i || other.list !== me.list) return
    const dx = other.x - me.x
    const dy = other.y - me.y
    if (Math.abs(dy) <= reach) {
      if (dx < 0) offer('left', j, -dx)
      else if (dx > 0) offer('right', j, dx)
    }
    if (Math.abs(dx) <= reach) {
      if (dy < 0) offer('up', j, -dy)
      else if (dy > 0) offer('down', j, dy)
    }
  })
  return [...new Set(Object.values(best).map((b) => b.at).filter((at) => at >= 0))]
}

/**
 * A random running blob (uniform among those that have a running neighbour) plus one of its running
 * neighbours (spec 15 N5): the nearest in the same row or column. Partners are taken in DOM order; with
 * two the coin flip is the same one as before (below 0.5 the earlier one). On a single column or a single
 * line the neighbours are exactly the previous and next blob, so the pair and the random stream match
 * the old DOM-neighbour rule. Returns two indexes into `blobs` (DOM order), or null when nobody has a partner.
 */
export function pickPair(blobs: readonly PairCandidate[], random: () => number): [number, number] | null {
  const partners = blobs.map((blob, i) =>
    blob.running ? nearestNeighbours(blobs, i).filter((j) => blobs[j].running).sort((a, b) => a - b) : [],
  )
  const eligible: number[] = []
  partners.forEach((list, i) => {
    if (list.length > 0) eligible.push(i)
  })
  if (eligible.length === 0) return null
  const i = eligible[Math.floor(random() * eligible.length)]
  const options = partners[i]
  const j = options.length === 1 ? options[0] : options[Math.floor(random() * options.length)]
  return [i, j]
}

/** `vertical` when the blobs sit more above each other than side by side (rows, lists); else `horizontal` (the "Also in the crew" line). */
export const axisOf = (a: { x: number; y: number }, b: { x: number; y: number }): Axis => (Math.abs(b.y - a.y) >= Math.abs(b.x - a.x) ? 'vertical' : 'horizontal')

/** A random wait inside [min, max] seconds, in milliseconds. */
export const rollDelayMs = ([min, max]: readonly [number, number], random: () => number): number => (min + random() * (max - min)) * 1000

// ---------- the controller ----------

const domOrder = (a: BlobHandle, b: BlobHandle): number => (a.body.compareDocumentPosition(b.body) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)

const centre = (blob: BlobHandle) => {
  const r = blob.body.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width }
}

/** Adapts a GSAP scene from `blobMotion` to what the scheduler needs. */
export const toActive = (scene: Scene | null): ActiveScene | null =>
  scene ? { cancel: scene.cancel, onDone: (done) => void scene.timeline.eventCallback('onComplete', done) } : null

// Taps, scroll and swipes (a swipe starts with a pointerdown) all keep scenes away
function listenToInput(onInput: () => void): () => void {
  const events = ['pointerdown', 'scroll', 'wheel'] as const
  for (const type of events) window.addEventListener(type, onInput, { capture: true, passive: true })
  return () => events.forEach((type) => window.removeEventListener(type, onInput, { capture: true }))
}

export function createCrewPlay({
  timing,
  buildScene: build,
  buildHop,
  pickKind,
  random = Math.random,
  now = Date.now,
  setTimer = (fn, ms) => window.setTimeout(fn, ms),
  clearTimer = (id) => window.clearTimeout(id as number),
  compare = domOrder,
  measure = centre,
  listenInput = listenToInput,
}: CrewPlayDeps): CrewPlayController {
  const blobs = new Set<PlayBlob>()
  let attached = false
  let timer: unknown = null
  let scene: { active: ActiveScene; blobs: PlayBlob[] } | null = null
  let hopping: ActiveScene | null = null
  let lastInput = -Infinity
  // True until the first scene of a stretch of "two or more blobs running": that wait is `firstDelay`, later ones are `gap`
  let first = true
  let stopListening: (() => void) | null = null

  const ordered = (): PlayBlob[] => [...blobs].sort(compare)
  const runningCount = (): number => ordered().filter((b) => b.isRunning()).length

  const clearWait = () => {
    if (timer !== null) clearTimer(timer)
    timer = null
  }
  const cancelScene = (smooth = false) => {
    scene?.active.cancel(smooth)
    scene = null
  }
  const arm = (range: readonly [number, number]) => {
    clearWait()
    timer = setTimer(tick, rollDelayMs(range, random))
  }

  // Scenes never start on top of each other, a hop, or fresh input; each skip re-rolls the gap
  function tick() {
    timer = null
    if (!attached || runningCount() < 2) {
      first = true
      return
    }
    first = false
    if (scene || hopping || now() - lastInput < timing.quietAfterInput * 1000) return arm(timing.gap)
    const list = ordered()
    // One measurement per blob and tick (every 8-20 s): the pair is chosen by where blobs really are (spec 15 A5)
    const spots = list.map((b) => measure(b))
    const pair = pickPair(
      list.map((b, k) => ({ list: b.list, running: b.isRunning(), ...spots[k] })),
      random,
    )
    if (!pair) return arm(timing.gap)
    const [x, y] = [list[pair[0]], list[pair[1]]]
    const [px, py] = [spots[pair[0]], spots[pair[1]]]
    const axis = axisOf(px, py)
    // a = the upper (or left) blob, as the scene builder expects; which one reacts is a coin flip
    const forward = axis === 'vertical' ? py.y >= px.y : py.x >= px.x
    const [a, b] = forward ? [x, y] : [y, x]
    const active = build(pickKind(random), a, b, axis, random() < 0.5 ? 'a' : 'b')
    if (!active) return arm(timing.gap)
    scene = { active, blobs: [a, b] }
    active.onDone(() => {
      if (scene?.active !== active) return
      scene = null
      arm(timing.gap)
    })
  }

  // The group changed: a paused participant cancels the scene, fewer than two running blobs stop the wait, two or more start it
  function evaluate() {
    if (!attached) return
    // A blob that paused or unmounted ends the scene
    if (scene && scene.blobs.some((b) => !blobs.has(b) || !b.isRunning())) {
      cancelScene()
      arm(timing.gap)
    }
    if (runningCount() < 2) {
      clearWait()
      cancelScene()
      first = true
    } else if (timer === null && !scene && !hopping) {
      arm(first ? timing.firstDelay : timing.gap)
    }
  }

  const onInput = () => {
    lastInput = now()
    if (scene) {
      cancelScene(true)
      arm(timing.gap)
    }
  }

  return {
    register(blob) {
      blobs.add(blob)
      return () => {
        blobs.delete(blob)
        evaluate()
      }
    },
    changed: evaluate,
    attach() {
      if (attached) return
      attached = true
      stopListening = listenInput(onInput)
      first = true
      evaluate()
    },
    hop() {
      cancelScene()
      clearWait()
      hopping?.cancel()
      const active = buildHop(ordered().filter((b) => b.isRunning()))
      hopping = active
      const finish = () => {
        if (hopping !== active) return
        hopping = null
        // No scene right after the crew moment either
        lastInput = now()
        evaluate()
      }
      if (active) active.onDone(finish)
      else finish()
    },
    detach() {
      attached = false
      stopListening?.()
      stopListening = null
      clearWait()
      cancelScene()
      hopping?.cancel()
      hopping = null
    },
  }
}
