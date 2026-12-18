import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { COMMIT_RATIO, FLICK_VELOCITY, rubberBand, settleDuration } from '../../animations/gesture'
import { useHorizontalSwipe } from '../../animations/useHorizontalSwipe'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'

interface ExerciseTrackProps {
  index: number
  count: number
  renderSlide: (index: number) => ReactNode
  /** A swipe committed to this exercise. */
  onCommit: (index: number) => void
  /** Edit mode: no swipes. */
  disabled: boolean
  /** Set to true right before changing `index` for a key press or an overview jump (F5: no animation). */
  instantRef: RefObject<boolean>
  /** True while a swipe or its settle runs: the hold button must not fire then (spec 06 §5.2). */
  onBusyChange: (busy: boolean) => void
}

/**
 * Previous, current and next exercise side by side (spec 06 §5.2). Only the middle slot is
 * interactive. The track sits one width to the left (xPercent -100) and `x` is the offset from rest.
 */
export function ExerciseTrack({ index, count, renderSlide, onCommit, disabled, instantRef, onBusyChange }: ExerciseTrackProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const widthRef = useRef(0)
  const previousIndex = useRef(index)
  const startX = useRef(0)
  const latest = useRef({ index, count, reduced, onCommit, onBusyChange })
  useLayoutEffect(() => {
    latest.current = { index, count, reduced, onCommit, onBusyChange }
  })

  // Re-measure on rotation or resize: kill any tween and snap to rest (spec 06 §13)
  useLayoutEffect(() => {
    const area = areaRef.current
    const track = trackRef.current
    if (!area || !track) return
    const observer = new ResizeObserver(() => {
      widthRef.current = area.clientWidth
      gsap.killTweensOf(track)
      gsap.set(track, { x: 0 })
      latest.current.onBusyChange(false)
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [])

  // The index changed by button, key or overview: the old exercise slides out (F4) or the view jumps (F5)
  useLayoutEffect(() => {
    const track = trackRef.current
    const from = previousIndex.current
    previousIndex.current = index
    if (!track || from === index) return
    if (instantRef.current) {
      instantRef.current = false
      gsap.killTweensOf(track)
      gsap.set(track, { x: 0 })
      return
    }
    // Swipe commits re-center themselves before this runs
    if (Math.abs(gsap.getProperty(track, 'x') as number) < 1 && !gsap.isTweening(track)) {
      const forward = index > from
      if (Math.abs(index - from) !== 1) return
      const w = widthRef.current
      if (latest.current.reduced) {
        gsap.fromTo(track, { opacity: 0, x: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
        return
      }
      // The old exercise sits in the slot it came from: start there and slide to rest
      gsap.fromTo(
        track,
        { x: forward ? w : -w },
        {
          x: 0,
          duration: sequence.focus.switchTap,
          ease: ease.drawer,
          onStart: () => latest.current.onBusyChange(true),
          onComplete: () => latest.current.onBusyChange(false),
        },
      )
    }
  }, [index, instantRef])

  useGSAP(() => {
    if (trackRef.current) gsap.set(trackRef.current, { xPercent: -100, x: 0 })
  })

  const swipe = useHorizontalSwipe({
    enabled: !disabled && count > 1,
    // Chip rows and inputs scroll or type on their own
    ignoreSelector: '[data-swipe-ignore], input, textarea',
    onStart: () => {
      const track = trackRef.current
      if (!track) return
      gsap.killTweensOf(track)
      startX.current = Number(gsap.getProperty(track, 'x')) || 0
      latest.current.onBusyChange(true)
    },
    onMove: (dx) => {
      const track = trackRef.current
      if (!track) return
      const { index: i, count: n } = latest.current
      const w = widthRef.current || 1
      const raw = startX.current + dx
      // Rubber band before the first and after the last exercise
      const atStart = i === 0 && raw > 0
      const atEnd = i === n - 1 && raw < 0
      gsap.set(track, { x: atStart || atEnd ? rubberBand(raw, w) : raw })
    },
    onEnd: ({ dx, velocity, cancelled }) => {
      const track = trackRef.current
      if (!track) return
      const { index: i, count: n, reduced: isReduced } = latest.current
      const w = widthRef.current || 1
      const x = Number(gsap.getProperty(track, 'x')) || 0
      // Left swipe = next exercise; at most one exercise per gesture
      const fast = Math.abs(velocity) >= FLICK_VELOCITY
      const wantsNext = fast ? velocity < 0 : dx < -w * COMMIT_RATIO
      const wantsPrev = fast ? velocity > 0 : dx > w * COMMIT_RATIO
      const target = cancelled ? i : wantsNext ? Math.min(i + 1, n - 1) : wantsPrev ? Math.max(i - 1, 0) : i
      const endX = target > i ? -w : target < i ? w : 0
      const tween = isReduced
        ? { duration: duration.fast, ease: ease.snappy }
        : { duration: settleDuration(endX - x, velocity, duration.base, duration.slow), ease: ease.drawer }
      gsap.to(track, {
        x: endX,
        ...tween,
        onComplete: () => {
          if (target !== i) {
            // Render the new exercise in the middle slot and re-center in the same frame
            flushSync(() => latest.current.onCommit(target))
            previousIndex.current = target
            gsap.set(track, { x: 0 })
          }
          latest.current.onBusyChange(false)
        },
      })
    },
  })

  const slots = [index - 1, index, index + 1]
  return (
    <div
      ref={areaRef}
      {...swipe}
      // Vertical scrolling keeps priority; the number zones opt out with touch-action: none
      className="relative min-w-0 flex-1 touch-pan-y overflow-x-clip"
    >
      <div ref={trackRef} className="flex h-full w-full">
        {slots.map((i) =>
          i < 0 || i >= count ? (
            <div key={`empty-${i - index}`} className="w-full shrink-0" aria-hidden="true" />
          ) : (
            <div key={i} className="w-full shrink-0" inert={i !== index || undefined} aria-hidden={i !== index || undefined}>
              {renderSlide(i)}
            </div>
          ),
        )}
      </div>
    </div>
  )
}
