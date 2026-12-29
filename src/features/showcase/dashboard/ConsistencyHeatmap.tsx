import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../../lib/gsap'
import { duration, ease } from '../../../lib/motion'
import type { HeatCell, HeatColumn } from './dashboardData'

const MAX_CELL = 20
const OUTLINE = 2
const BAND_H = 3
/** Below this row pitch the day letters would run into each other. */
const LABEL_PITCH = 11
const DAY_LETTERS = ['M', '', 'W', '', 'F', '', 'S']

const cellClass = (cell: HeatCell): string => {
  if (cell.state === 'future') return 'fill-none stroke-surface-3'
  if (cell.count === 0) return 'fill-surface-3'
  return cell.count === 1 ? 'fill-primary-60' : 'fill-accent'
}

interface Props {
  columns: readonly HeatColumn[]
  /** First and last selected column. */
  selection: [number, number]
  /** The selection follows a dragging finger: move without easing. */
  direct: boolean
  /** Spoken name: the summary line under the grid. */
  label: string
}

/** One square per day, one column per week (spec 20 §6.8.2 C). One SVG, no per-cell listeners. */
export function ConsistencyHeatmap({ columns, selection, direct, label }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const outlineRef = useRef<SVGRectElement>(null)
  const [width, setWidth] = useState(0)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const count = columns.length
  const gap = count > 12 ? 1 : 2
  const cell = Math.max(1, Math.min(MAX_CELL, Math.floor((width - 2 * OUTLINE - (count - 1) * gap) / count)))
  const pitch = cell + gap
  const gridH = 7 * pitch - gap
  const [first, last] = selection
  const left = OUTLINE + first * pitch - OUTLINE / 2
  const span = (last - first) * pitch + cell + OUTLINE
  const placed = useRef<{ count: number; cell: number } | null>(null)

  useGSAP(
    () => {
      const rect = outlineRef.current
      if (!rect || width === 0) return
      // smoothOrigin off: GSAP would otherwise shift the rect to keep it in place when the scale changes
      const to = { x: left, scaleX: span, transformOrigin: '0 0', smoothOrigin: false }
      // A new grid (first size, range switch, resize) places the outline; only a new selection moves it
      const sameGrid = placed.current?.count === count && placed.current.cell === cell
      placed.current = { count, cell }
      // overwrite on set too: the tween of the press before a flick would keep writing its old week
      if (reduced || direct || !sameGrid) gsap.set(rect, { ...to, overwrite: true })
      else gsap.to(rect, { ...to, duration: duration.fast, ease: ease.snappy, overwrite: true })
    },
    { dependencies: [left, span, count, cell, width, direct, reduced] },
  )

  const svgW = count * pitch - gap + 2 * OUTLINE
  const svgH = gridH + 2 * OUTLINE + BAND_H

  return (
    <div className="flex items-start gap-1">
      {count <= 12 && pitch >= LABEL_PITCH ? (
        <div aria-hidden="true" className="type-label-s flex w-3 shrink-0 flex-col text-text-low" style={{ paddingTop: OUTLINE, rowGap: gap }}>
          {DAY_LETTERS.map((letter, i) => (
            <span key={i} className="flex items-center justify-center leading-none" style={{ height: cell }}>
              {letter}
            </span>
          ))}
        </div>
      ) : null}
      <div ref={rootRef} className="min-w-0 flex-1">
        {width > 0 ? (
          <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} role="img" aria-label={label} className="block">
            {columns.map((column, x) => (
              <g key={column.from} transform={`translate(${OUTLINE + x * pitch} ${OUTLINE})`}>
                {column.cells.map((c, y) =>
                  c.state === 'before' ? null : (
                    <rect key={c.date} y={y * pitch} width={cell} height={cell} rx={cell / 6} className={cellClass(c)} data-count={c.count} />
                  ),
                )}
                {column.goalMet ? <rect y={gridH + OUTLINE} width={cell} height={BAND_H} className="fill-primary-20" data-band="" /> : null}
              </g>
            ))}
            <rect
              ref={outlineRef}
              y={OUTLINE / 2}
              width={1}
              height={gridH + OUTLINE}
              fill="none"
              strokeWidth={OUTLINE}
              vectorEffect="non-scaling-stroke"
              className="stroke-primary-text"
              data-outline=""
            />
          </svg>
        ) : null}
      </div>
    </div>
  )
}
