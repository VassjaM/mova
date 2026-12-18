import { useEffect, useRef, type RefObject } from 'react'
import { gsap } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import {
  AXIS_LOCK_PX,
  COMMIT_RATIO,
  FLICK_VELOCITY,
  SHEET_OVERDRAG,
  clamp,
  createVelocityTracker,
  rubberBand,
  settleDuration,
} from './gesture'

interface SheetDragOptions {
  panelRef: RefObject<HTMLElement | null>
  scrimRef: RefObject<HTMLElement | null>
  grainRef: RefObject<HTMLElement | null>
  headerRef: RefObject<HTMLElement | null>
  bodyRef: RefObject<HTMLElement | null>
  enabled: boolean
  /** False while the sheet closes: a drag then would kill the exit tween and strand the dialog. */
  open: boolean
  reduced: boolean
  /** Called at release when the sheet is dismissed; the hook then runs the exit tween itself. */
  onDismiss: () => void
  /** Called when that exit tween has finished. */
  onDismissed: () => void
}

// A drag started inside such an element belongs to it (e.g. the reorder grip of the overview, spec 06 §5.4)
const DRAG_IGNORE_SELECTOR = '[data-sheet-drag-ignore]'
const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]'

/**
 * Swipe down to dismiss (spec 02 §6.5). Touch and pen only; raw events, because the body must
 * decide on the very first touchmove whether to take over from native scrolling.
 */
export function useSheetDrag(options: SheetDragOptions) {
  // Latest options for handlers that live as long as the sheet
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  const { enabled } = options

  useEffect(() => {
    const { panelRef, headerRef, bodyRef } = latest.current
    const panel = panelRef.current
    const header = headerRef.current
    const body = bodyRef.current
    if (!enabled || !panel || !header || !body) return

    const tracker = createVelocityTracker()
    let active = false
    let panelHeight = 0
    let startY = 0
    let startOffset = 0
    let y = 0

    const targets = () => {
      const { scrimRef, grainRef } = latest.current
      return [scrimRef.current, grainRef.current].filter((el): el is HTMLElement => el !== null)
    }

    const begin = (clientY: number, timeMs: number) => {
      const { scrimRef, grainRef } = latest.current
      // Take over from a running open/snap tween and continue from the current position
      gsap.killTweensOf([panel, scrimRef.current, grainRef.current])
      panelHeight = panel.offsetHeight
      startOffset = Number(gsap.getProperty(panel, 'y')) || 0
      startY = clientY
      y = startOffset
      tracker.reset()
      tracker.add(clientY, timeMs)
      active = true
    }

    const move = (clientY: number, timeMs: number) => {
      tracker.add(clientY, timeMs)
      const raw = startOffset + (clientY - startY)
      // 1:1 downwards; lifting meets rising resistance
      y = raw >= 0 ? raw : rubberBand(raw, SHEET_OVERDRAG)
      gsap.set(panel, { y })
      gsap.set(targets(), { opacity: 1 - clamp(y / panelHeight, 0, 1) })
    }

    const end = (cancelled: boolean, releaseY: number, releaseTime: number) => {
      if (!active) return
      active = false
      const { reduced, onDismiss, onDismissed } = latest.current
      // A rested finger sends no move events: the release sample makes old speed age out
      tracker.add(releaseY, releaseTime)
      const v = cancelled ? 0 : tracker.velocity(releaseTime) // px/s, positive = down
      const dismiss = v >= FLICK_VELOCITY || (v > -FLICK_VELOCITY && y >= panelHeight * COMMIT_RATIO)

      if (dismiss) {
        onDismiss()
        if (reduced) {
          // Fade out from where the finger left it
          gsap.to([panel, ...targets()], { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: onDismissed })
        } else {
          const dur = settleDuration(panelHeight - y, v, sequence.sheet.dismissMin, duration.exit)
          gsap.to(panel, { y: panelHeight, duration: dur, ease: ease.drawer, onComplete: onDismissed })
          gsap.to(targets(), { opacity: 0, duration: dur, ease: ease.drawer })
        }
        return
      }
      // Snap back
      const snapDuration = reduced ? duration.fast : settleDuration(y, v, duration.base, duration.slow)
      gsap.to(panel, {
        y: 0,
        duration: snapDuration,
        ease: reduced ? ease.snappy : ease.drawer,
      })
      gsap.to(targets(), {
        opacity: 1,
        duration: snapDuration,
        ease: reduced ? ease.snappy : ease.drawer,
      })
    }

    // Header and grabber: always a sheet drag (pointer events, touch-action: none)
    let headerPointer = -1
    let headerDragging = false
    let headerStart = { x: 0, y: 0 }
    const onHeaderDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || headerPointer !== -1 || !latest.current.open) return
      headerPointer = event.pointerId
      headerDragging = false
      headerStart = { x: event.clientX, y: event.clientY }
    }
    const onHeaderMove = (event: PointerEvent) => {
      if (event.pointerId !== headerPointer) return
      if (!headerDragging) {
        if (Math.hypot(event.clientX - headerStart.x, event.clientY - headerStart.y) < AXIS_LOCK_PX) return
        headerDragging = true
        begin(event.clientY, event.timeStamp)
        // Capture only once it is a drag, so a plain tap on the close button still clicks it
        header.setPointerCapture(event.pointerId)
      }
      move(event.clientY, event.timeStamp)
    }
    const onHeaderEnd = (event: PointerEvent) => {
      if (event.pointerId !== headerPointer) return
      headerPointer = -1
      if (headerDragging) end(event.type === 'pointercancel', event.clientY, event.timeStamp)
      headerDragging = false
    }

    // Body: only when scrolled to the top and the first move goes down
    let touchId: number | null = null
    let touchTaken = false
    let touchStartY = 0
    let touchStartTime = 0
    let decided = false
    let ignored = false
    const onTouchStart = (event: TouchEvent) => {
      if (touchId !== null || !latest.current.open) return // multi-touch: only the first finger counts
      const touch = event.changedTouches[0]
      touchId = touch.identifier
      touchStartY = touch.clientY
      touchStartTime = event.timeStamp
      decided = false
      touchTaken = false
      ignored = event.target instanceof Element && event.target.closest(DRAG_IGNORE_SELECTOR) !== null
    }
    const onTouchMove = (event: TouchEvent) => {
      const touch = Array.from(event.changedTouches).find((t) => t.identifier === touchId)
      if (!touch) return
      if (!decided) {
        decided = true
        const typing = document.activeElement?.matches(TEXT_FIELD_SELECTOR) && body.contains(document.activeElement)
        const down = touch.clientY - touchStartY > 0
        touchTaken = body.scrollTop <= 0 && down && !typing && !ignored
        if (touchTaken) begin(touchStartY, touchStartTime)
      }
      if (!touchTaken) return
      // Stops the native scroll for the rest of this touch (only works before it started)
      event.preventDefault()
      move(touch.clientY, event.timeStamp)
    }
    const onTouchEnd = (event: TouchEvent) => {
      if (!Array.from(event.changedTouches).some((t) => t.identifier === touchId)) return
      touchId = null
      if (touchTaken) end(event.type === 'touchcancel', event.changedTouches[0].clientY, event.timeStamp)
      touchTaken = false
    }

    header.addEventListener('pointerdown', onHeaderDown)
    header.addEventListener('pointermove', onHeaderMove)
    header.addEventListener('pointerup', onHeaderEnd)
    header.addEventListener('pointercancel', onHeaderEnd)
    body.addEventListener('touchstart', onTouchStart, { passive: true })
    body.addEventListener('touchmove', onTouchMove, { passive: false })
    body.addEventListener('touchend', onTouchEnd)
    body.addEventListener('touchcancel', onTouchEnd)
    return () => {
      // A route change mid-dismiss must not leave a tween calling back after unmount
      const { scrimRef, grainRef } = latest.current
      gsap.killTweensOf([panel, scrimRef.current, grainRef.current])
      header.removeEventListener('pointerdown', onHeaderDown)
      header.removeEventListener('pointermove', onHeaderMove)
      header.removeEventListener('pointerup', onHeaderEnd)
      header.removeEventListener('pointercancel', onHeaderEnd)
      body.removeEventListener('touchstart', onTouchStart)
      body.removeEventListener('touchmove', onTouchMove)
      body.removeEventListener('touchend', onTouchEnd)
      body.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [enabled])
}
