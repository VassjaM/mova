import { AXIS_LOCK_PX, AXIS_MAX_ANGLE_DEG, EDGE_ZONE, createVelocityTracker } from './gesture.ts'

export interface SwipeEnd {
  /** Total horizontal travel in px from the touch start (negative = left). */
  dx: number
  /** px/s at release, positive = right. 0 when the pointer was cancelled. */
  velocity: number
  cancelled: boolean
}

/** The pointer fields the core reads, so tests can pass plain objects. */
export type SwipePointerEvent = Pick<PointerEvent, 'pointerId' | 'isPrimary' | 'pointerType' | 'clientX' | 'clientY' | 'timeStamp' | 'target'>

export interface SwipeCoreOptions {
  /** Read on pointerdown (pager: compact tier and no sheet open). */
  enabled: () => boolean
  /** Elements that never start a swipe (chip rows, inputs). */
  ignoreSelector?: string
  /** Touch accepted, axis not decided yet (the pager pauses its settle here). */
  onPress?: () => void
  /** Axis locked horizontal; lockDx is the dx at the lock (consumers may rebase on it). */
  onStart: (lockDx: number) => void
  /** dx from the touch start. */
  onMove: (dx: number) => void
  onEnd: (end: SwipeEnd) => void
  /** The touch will not be a swipe (vertical lock), or a touch that never dragged was lifted. */
  onAbandon?: () => void
}

export interface SwipeCore {
  pointerDown(event: SwipePointerEvent): void
  pointerMove(event: SwipePointerEvent): void
  pointerUp(event: SwipePointerEvent): void
  pointerCancel(event: SwipePointerEvent): void
  /** The current touch ends as ignored: no onEnd, onAbandon at lift. */
  cancel(): void
  readonly dragging: boolean
}

type Phase = 'idle' | 'pending' | 'dragging' | 'ignored'

const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)

/**
 * The one horizontal swipe recognizer (spec 02 §4, spec 19 §2.3), shared by the pager, the workout
 * screen and Wrapped. Touch and pen only, never from the window edges (Safari back/forward), one
 * pointer, a vertical start belongs to scrolling. A new primary touch resets a gesture whose
 * pointerup was lost; a second finger cancels an undecided swipe. Thresholds live in gesture.ts.
 */
export function createHorizontalSwipe(options: SwipeCoreOptions): SwipeCore {
  let phase: Phase = 'idle'
  let pointerId = -1
  let startX = 0
  let startY = 0
  const tracker = createVelocityTracker()

  const abandon = () => options.onAbandon?.()

  return {
    get dragging() {
      return phase === 'dragging'
    },

    pointerDown(event) {
      // A new primary touch is a new gesture: recovers from a lost pointerup / pointercancel
      if (event.isPrimary && phase !== 'idle') phase = 'idle'
      if (phase !== 'idle') {
        // A second finger: abort an undecided gesture, ignore it during a drag
        if (event.pointerId !== pointerId && phase === 'pending') phase = 'ignored'
        return
      }
      if (event.pointerType === 'mouse') return
      if (!options.enabled()) return
      pointerId = event.pointerId
      const target = event.target as Element | null
      const inEdge = event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE
      const ignored = !!options.ignoreSelector && !!target && typeof target.closest === 'function' && !!target.closest(options.ignoreSelector)
      if (inEdge || ignored) {
        phase = 'ignored'
        return
      }
      startX = event.clientX
      startY = event.clientY
      tracker.reset()
      tracker.add(event.clientX, event.timeStamp)
      phase = 'pending'
      options.onPress?.()
    },

    pointerMove(event) {
      if (event.pointerId !== pointerId) return
      const dx = event.clientX - startX
      if (phase === 'pending') {
        const dy = event.clientY - startY
        if (Math.hypot(dx, dy) < AXIS_LOCK_PX) return
        if (Math.abs(dy) <= Math.abs(dx) * ANGLE_TAN) {
          phase = 'dragging'
          options.onStart(dx)
        } else {
          phase = 'ignored' // the browser scrolls vertically; the axis never changes mid-gesture
          abandon()
          return
        }
      }
      if (phase !== 'dragging') return
      tracker.add(event.clientX, event.timeStamp)
      options.onMove(dx)
    },

    pointerUp(event) {
      finish(event, false)
    },

    pointerCancel(event) {
      finish(event, true)
    },

    cancel() {
      if (phase === 'pending' || phase === 'dragging') phase = 'ignored'
    },
  }

  function finish(event: SwipePointerEvent, cancelled: boolean) {
    if (event.pointerId !== pointerId) return
    if (phase !== 'dragging') {
      phase = 'idle'
      abandon()
      return
    }
    phase = 'idle'
    tracker.add(event.clientX, event.timeStamp)
    options.onEnd({
      dx: event.clientX - startX,
      velocity: cancelled ? 0 : tracker.velocity(event.timeStamp),
      cancelled,
    })
  }
}
