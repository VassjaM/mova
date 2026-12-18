import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'
import { AXIS_LOCK_PX, AXIS_MAX_ANGLE_DEG, CLICK_SUPPRESS_MS, EDGE_ZONE, createVelocityTracker } from './gesture'

export interface SwipeEnd {
  /** Total horizontal travel in px (negative = left). */
  dx: number
  /** px/s at release, positive = right. 0 when the pointer was cancelled. */
  velocity: number
  cancelled: boolean
}

export interface HorizontalSwipeOptions {
  enabled: boolean
  /** Elements that never start a swipe (chip rows, inputs). */
  ignoreSelector?: string
  /** The gesture just locked to the horizontal axis. */
  onStart: () => void
  onMove: (dx: number) => void
  onEnd: (end: SwipeEnd) => void
}

const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)

/**
 * Horizontal swipe with the pager's axis rule (spec 06 §5.2): touch and pen only, never from the
 * window edges (Safari back/forward), one pointer, a vertical start belongs to scrolling. A swipe
 * that committed swallows the click that follows, so a swipe starting on a button never presses it.
 * The pager keeps its own recognizer; both use the constants and helpers of gesture.ts.
 */
export function useHorizontalSwipe(options: HorizontalSwipeOptions) {
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  const state = useRef<{ id: number; x: number; y: number; locked: 'x' | 'y' | null } | null>(null)
  const tracker = useRef(createVelocityTracker())
  const suppressUntil = useRef(0)

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const { enabled, ignoreSelector } = latest.current
    if (!enabled || state.current || !event.isPrimary || event.pointerType === 'mouse') return
    if (event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE) return
    if (ignoreSelector && event.target instanceof Element && event.target.closest(ignoreSelector)) return
    state.current = { id: event.pointerId, x: event.clientX, y: event.clientY, locked: null }
    tracker.current.reset()
    tracker.current.add(event.clientX, event.timeStamp)
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const s = state.current
    if (!s || s.id !== event.pointerId || s.locked === 'y') return
    const dx = event.clientX - s.x
    const dy = event.clientY - s.y
    if (s.locked === null) {
      if (Math.hypot(dx, dy) < AXIS_LOCK_PX) return
      s.locked = Math.abs(dy) <= Math.abs(dx) * ANGLE_TAN ? 'x' : 'y'
      if (s.locked === 'y') return
      event.currentTarget.setPointerCapture(event.pointerId)
      latest.current.onStart()
    }
    tracker.current.add(event.clientX, event.timeStamp)
    latest.current.onMove(dx)
  }

  const finish = (event: PointerEvent<HTMLElement>) => {
    const s = state.current
    if (!s || s.id !== event.pointerId) return
    state.current = null
    if (s.locked !== 'x') return
    const cancelled = event.type === 'pointercancel'
    tracker.current.add(event.clientX, event.timeStamp)
    suppressUntil.current = performance.now() + CLICK_SUPPRESS_MS
    latest.current.onEnd({
      dx: event.clientX - s.x,
      velocity: cancelled ? 0 : tracker.current.velocity(event.timeStamp),
      cancelled,
    })
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (performance.now() < suppressUntil.current) {
        event.stopPropagation()
        event.preventDefault()
      }
    },
  }
}
