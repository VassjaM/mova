import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { AXIS_LOCK_PX, AXIS_MAX_ANGLE_DEG, EDGE_ZONE } from '../../../animations/gesture'
import { CHART_H } from '../../../components/BarChart'

const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)

interface ScrubBarsProps {
  index: number
  count: number
  label: string
  valueText: string
  /** `scrub` = the finger or mouse is dragging, so followers must not ease. */
  onSelect: (index: number, scrub: boolean) => void
}

/**
 * Transparent slider over the plot of BarChart: tap, scrub or keys pick a period (spec 20 §6.8.3).
 * Same pointer rules as LineChart: a vertical swipe stays a page scroll.
 */
export function ScrubBars({ index, count, label, valueText, onSelect }: ScrubBarsProps) {
  const drag = useRef<{ id: number; startX: number; startY: number; mode: 'pending' | 'scrub' | 'scroll' } | null>(null)

  const barAt = (element: HTMLElement, clientX: number): number => {
    const box = element.getBoundingClientRect()
    return Math.min(count - 1, Math.max(0, Math.floor(((clientX - box.left) / box.width) * count)))
  }
  const select = (next: number, scrub: boolean) => onSelect(Math.min(count - 1, Math.max(0, next)), scrub)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || !event.isPrimary) return
    // Leave the edges to the iOS back swipe
    if (event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE) return
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, mode: event.pointerType === 'mouse' ? 'scrub' : 'pending' }
    if (event.pointerType === 'mouse') {
      event.currentTarget.setPointerCapture(event.pointerId)
      select(barAt(event.currentTarget, event.clientX), false)
    }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    if (d.mode === 'pending') {
      const dx = Math.abs(event.clientX - d.startX)
      const dy = Math.abs(event.clientY - d.startY)
      if (Math.max(dx, dy) < AXIS_LOCK_PX) return
      d.mode = dx > dy && dy <= dx * ANGLE_TAN ? 'scrub' : 'scroll'
      if (d.mode === 'scrub') event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (d.mode === 'scrub') select(barAt(event.currentTarget, event.clientX), true)
  }
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    // A tap: the finger never moved far enough to decide an axis
    if (d.mode === 'pending' && event.type === 'pointerup') select(barAt(event.currentTarget, event.clientX), false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Shortcuts such as Alt + Left (back) stay with the browser
    if (event.altKey || event.metaKey || event.ctrlKey) return
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: count - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    select(next, false)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={index + 1}
      aria-valuetext={valueText}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
      className="absolute inset-x-0 top-0 cursor-ew-resize rounded-xs select-none"
      // The plot only: the layer must not cover the labels under the chart
      style={{ height: CHART_H, touchAction: 'pan-y' }}
    />
  )
}
