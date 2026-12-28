import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'
import { CLICK_SUPPRESS_MS } from './gesture'
import { createHorizontalSwipe, type SwipeCore, type SwipeEnd } from './horizontalSwipe'

export type { SwipeEnd }

export interface HorizontalSwipeOptions {
  enabled: boolean
  /** Elements that never start a swipe (chip rows, inputs). */
  ignoreSelector?: string
  /** The gesture just locked to the horizontal axis (lockDx: dx at the lock). */
  onStart: (lockDx?: number) => void
  onMove: (dx: number) => void
  onEnd: (end: SwipeEnd) => void
}

/**
 * React wrapper around the shared swipe core (horizontalSwipe.ts), which the pager uses too. It adds
 * pointer capture at the lock, and swallows the click that follows a committed swipe so a swipe
 * starting on a button never presses it.
 */
export function useHorizontalSwipe(options: HorizontalSwipeOptions) {
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  const suppressUntil = useRef(0)
  const lastDx = useRef(0)

  // Created on the first touch (never during render); the selector of both consumers is constant
  const coreRef = useRef<SwipeCore | null>(null)
  const getCore = () =>
    (coreRef.current ??= createHorizontalSwipe({
      enabled: () => latest.current.enabled,
      ignoreSelector: latest.current.ignoreSelector,
      onStart: (lockDx) => latest.current.onStart(lockDx),
      onMove: (dx) => {
        lastDx.current = dx
        latest.current.onMove(dx)
      },
      onEnd: (end) => {
        suppressUntil.current = performance.now() + CLICK_SUPPRESS_MS
        latest.current.onEnd(end)
      },
    }))

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const core = getCore()
      // A new primary touch while a swipe is still open means its pointerup was lost: the core resets,
      // so tell the consumer the swipe was cancelled (it settles back and frees its busy state).
      // Called directly, so no click suppression is armed.
      if (event.isPrimary && core.dragging) latest.current.onEnd({ dx: lastDx.current, velocity: 0, cancelled: true })
      core.pointerDown(event.nativeEvent)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const core = getCore()
      const wasDragging = core.dragging
      core.pointerMove(event.nativeEvent)
      if (!wasDragging && core.dragging) event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => getCore().pointerUp(event.nativeEvent),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => getCore().pointerCancel(event.nativeEvent),
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (performance.now() < suppressUntil.current) {
        event.stopPropagation()
        event.preventDefault()
      }
    },
  }
}
