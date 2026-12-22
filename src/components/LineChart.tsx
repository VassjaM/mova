/**
 * Line and step chart (spec 07 §4.4.2-4.4.3, §4.9): plain SVG + GSAP, no chart library.
 * x is time (dates, so gaps are honest), marks are straight segments (smoothing would invent
 * values), the record point is the only gold mark. Tap or scrub selects the nearest point;
 * the parent supplies the readout and the ‹ / › buttons (button alternative).
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AXIS_LOCK_PX, AXIS_MAX_ANGLE_DEG, EDGE_ZONE } from '../animations/gesture'
import { useReducedMotion } from '../animations/useReducedMotion'
import { niceTicks, nearestIndex, yDomain, type ChartPoint } from '../features/progress/chartData'
import { gsap, useGSAP } from '../lib/gsap'
import { useLayoutTier } from '../lib/layout'
import { duration, ease, sequence } from '../lib/motion'

/** Chart geometry in px (spec 07 §4.4.2). */
const GEOMETRY = {
  insetLeft: 40, // room for the y labels
  insetRight: 12,
  insetTop: 12,
  insetBottom: 22, // x labels
  heightCompact: 200,
  heightMedium: 240,
  line: 2,
  stepBase: 1, // step chart: the thin base that carries the risers
  dashedLine: 1.5,
  dash: '4 4',
  guide: 1,
  dot: 4,
  dotLatest: 5,
  dotRecord: 6,
  selectionRing: 9,
  selectionStroke: 2,
} as const

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)

const dayNum = (date: string): number => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86_400_000

export interface LineChartProps {
  /** Visible points of the range, oldest first. */
  points: ChartPoint[]
  recordId?: string | null
  selectedId: string | null
  onSelect: (id: string) => void
  /** y label of a value, e.g. "102.5" or "1:30". */
  format: (y: number) => string
  ariaLabel: string
  curve?: 'linear' | 'step'
  /** Step only: the value in effect at the range start (no point there). */
  carryIn?: number | null
  /** Step only: dashed segment from the last point to the end of the range. */
  extendToToday?: boolean
  /** The y range spans at least this much (body weight: 4 kg). */
  minSpan?: number
  /** Smaller values sit higher (pace: faster is up, spec 12 §6.4). */
  invertY?: boolean
  /** x domain, 'YYYY-MM-DD'. */
  from: string
  to: string
  /** Bumped to play the C1 draw again (first data render plays it by itself). */
  drawKey?: string | number
  /** Changes when the metric or range changes: C2 crossfade, no redraw. */
  marksKey: string
}

export function LineChart({
  points,
  recordId = null,
  selectedId,
  onSelect,
  format,
  ariaLabel,
  curve = 'linear',
  carryIn = null,
  extendToToday = false,
  minSpan = 0,
  invertY = false,
  from,
  to,
  drawKey = 0,
  marksKey,
}: LineChartProps) {
  const reduced = useReducedMotion()
  const tier = useLayoutTier()
  const height = tier === 'compact' ? GEOMETRY.heightCompact : GEOMETRY.heightMedium
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const plotLeft = GEOMETRY.insetLeft
  const plotRight = Math.max(width - GEOMETRY.insetRight, plotLeft + 1)
  const plotTop = GEOMETRY.insetTop
  const plotBottom = height - GEOMETRY.insetBottom

  const x0 = dayNum(from)
  const x1 = Math.max(dayNum(to), x0 + 1)
  const xOf = (date: string) => plotLeft + ((dayNum(date) - x0) / (x1 - x0)) * (plotRight - plotLeft)

  const values = [...points.map((p) => p.y), ...(curve === 'step' && carryIn !== null ? [carryIn] : [])]
  const domain = values.length > 0 ? yDomain(values, minSpan) : { min: 0, max: 1 }
  const yShare = (v: number) => (v - domain.min) / (domain.max - domain.min)
  const yOf = (v: number) => (invertY ? plotTop + yShare(v) * (plotBottom - plotTop) : plotBottom - yShare(v) * (plotBottom - plotTop))
  const ticks = values.length > 0 ? niceTicks(domain.min, domain.max, 3) : []

  const single = points.length === 1 && !(curve === 'step' && carryIn !== null)
  const px = points.map((p) => xOf(p.x))
  const py = points.map((p) => (single ? (plotTop + plotBottom) / 2 : yOf(p.y)))

  // Straight segments, or step-after (horizontal to the next x, then vertical)
  let path = ''
  if (points.length > 0 && !single) {
    if (curve === 'step') {
      const startY = carryIn !== null ? yOf(carryIn) : py[0]
      path = `M ${carryIn !== null ? plotLeft : px[0]} ${startY}`
      if (carryIn !== null) path += ` H ${px[0]} V ${py[0]}`
      for (let i = 1; i < points.length; i++) path += ` H ${px[i]} V ${py[i]}`
    } else {
      path = points.map((_, i) => `${i === 0 ? 'M' : 'L'} ${px[i]} ${py[i]}`).join(' ')
    }
  }
  // Step only: one strong hold per value in effect (carry-in, then each entry up to the next one); the base keeps the risers
  const holds: string[] = []
  if (curve === 'step' && !single) {
    if (carryIn !== null && points.length > 0) holds.push(`M ${plotLeft} ${yOf(carryIn)} H ${px[0]}`)
    for (let i = 0; i < points.length - 1; i++) holds.push(`M ${px[i]} ${py[i]} H ${px[i + 1]}`)
  }
  const last = points.length - 1
  const dashed = curve === 'step' && extendToToday && last >= 0 ? `M ${px[last]} ${py[last]} H ${plotRight}` : ''
  // A step chart with no point but a carried-in value is just the dashed line
  const carryOnly = curve === 'step' && points.length === 0 && carryIn !== null ? `M ${plotLeft} ${yOf(carryIn)} H ${plotRight}` : ''

  const selectedIndex = Math.max(points.findIndex((p) => p.id === selectedId), 0)
  const selX = px[selectedIndex] ?? 0
  const selY = py[selectedIndex] ?? 0

  // ---- C1 draw (first data render and replays), C2 crossfade (metric / range), C3 selection move ----
  const rootRef = useRef<SVGSVGElement>(null)
  const drawn = useRef<string | number | null>(null)
  const lastMarks = useRef<string | null>(null)
  const ready = width > 0
  useGSAP(
    () => {
      const root = rootRef.current
      if (!root || !ready) return
      const marks = root.querySelector('[data-marks]')
      if (!marks) return
      const line = root.querySelector<SVGPathElement>('[data-line]')
      // B2: holds fade in together with the points
      const dots = root.querySelectorAll('[data-dot], [data-hold]')
      const record = root.querySelector('[data-record]')
      const dashedParts = root.querySelectorAll('[data-dashed]')
      const firstDraw = drawn.current !== drawKey
      if (points.length === 0) return
      if (firstDraw) {
        drawn.current = drawKey
        lastMarks.current = marksKey
        if (reduced) {
          gsap.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
          return
        }
        // C1: the line draws, points appear as the draw reaches them, the record point last
        const tl = gsap.timeline()
        if (line) tl.fromTo(line, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: duration.emphasis, ease: ease.snappy }, 0)
        const pointsAt = duration.emphasis * sequence.progress.pointFadeAt
        tl.fromTo(dots, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy }, line ? pointsAt : 0)
        // B2: "still counts" is the last thing to appear: the dashed stretch fades in after the draw
        if (dashedParts.length > 0) tl.fromTo(dashedParts, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy }, line ? duration.emphasis : 0)
        if (record)
          tl.fromTo(
            record,
            { opacity: 0, scale: sequence.progress.prScale, transformOrigin: '50% 50%' },
            { opacity: 1, scale: 1, duration: duration.base, ease: ease.snappy, clearProps: 'transform' },
            (line ? duration.emphasis : 0) + duration.fast,
          )
        return () => {
          tl.kill()
        }
      }
      if (lastMarks.current !== marksKey) {
        lastMarks.current = marksKey
        // C2: the plot crossfades, it never redraws (frequent action)
        gsap.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: reduced ? duration.fast : duration.base, ease: ease.snappy })
      }
    },
    { dependencies: [ready, drawKey, marksKey, points.length > 0], scope: rootRef, revertOnUpdate: false },
  )

  const instant = useRef(true)
  const ringRef = useRef<SVGCircleElement>(null)
  const guideRef = useRef<SVGLineElement>(null)
  useGSAP(
    () => {
      const ring = ringRef.current
      const guide = guideRef.current
      if (!ring || !guide) return
      // C3: a button or key moves the ring; a scrub follows the finger directly (C4)
      const move = instant.current || reduced ? gsap.set : (targets: gsap.TweenTarget, vars: gsap.TweenVars) => gsap.to(targets, { ...vars, duration: duration.fast, ease: ease.snappy })
      move(ring, { x: selX, y: selY })
      move(guide, { x: selX })
      instant.current = false
    },
    { dependencies: [selX, selY, reduced], scope: rootRef, revertOnUpdate: false },
  )

  // ---- pointer: tap selects, a horizontal scrub follows the finger ----
  const drag = useRef<{ id: number; startX: number; startY: number; mode: 'pending' | 'scrub' | 'scroll' } | null>(null)

  const nearest = (clientX: number): string | null => {
    const rect = wrapRef.current?.getBoundingClientRect()
    if (!rect || points.length === 0) return null
    const idx = nearestIndex(px, clientX - rect.left)
    return points[idx].id
  }
  const select = (id: string | null) => {
    if (id === null || id === selectedId) return
    instant.current = true
    onSelect(id)
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || !event.isPrimary) return
    if (event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE) return
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, mode: event.pointerType === 'mouse' ? 'scrub' : 'pending' }
    if (event.pointerType === 'mouse') {
      event.currentTarget.setPointerCapture(event.pointerId)
      select(nearest(event.clientX))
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
    if (d.mode === 'scrub') select(nearest(event.clientX))
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    // A press without travel is a tap
    if (d.mode === 'pending') select(nearest(event.clientX))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = points.findIndex((p) => p.id === selectedId)
    const target =
      event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1 : event.key === 'Home' ? 0 : event.key === 'End' ? points.length - 1 : null
    if (target === null) return
    event.preventDefault()
    const next = points[Math.min(Math.max(target, 0), points.length - 1)]
    if (next) select(next.id)
  }

  const latestId = points[points.length - 1]?.id
  const fromMonth = MONTHS[Number(from.slice(5, 7)) - 1]
  const toMonth = MONTHS[Number(to.slice(5, 7)) - 1]

  return (
    <div
      ref={wrapRef}
      role="group"
      aria-roledescription="chart"
      aria-label={ariaLabel}
      tabIndex={0}
      data-sheet-drag-ignore
      data-swipe-ignore
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="w-full rounded-m select-none"
      style={{ height, touchAction: 'pan-y' }}
    >
      {ready ? (
        <svg ref={rootRef} width={width} height={height} aria-hidden="true" className="block overflow-visible">
          <g>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={plotLeft} x2={plotRight} y1={yOf(tick)} y2={yOf(tick)} className="stroke-primary-20" strokeWidth={GEOMETRY.guide} />
                <text x={plotLeft - 8} y={yOf(tick)} textAnchor="end" dominantBaseline="middle" className="type-label-s fill-text-low tabular">
                  {format(tick)}
                </text>
              </g>
            ))}
            <text x={plotLeft} y={height - 4} className="type-label-s fill-text-low">
              {fromMonth}
            </text>
            <text x={plotRight} y={height - 4} textAnchor="end" className="type-label-s fill-text-low">
              {toMonth}
            </text>
          </g>

          <g data-marks>
            {carryOnly ? <path data-dashed d={carryOnly} fill="none" className="stroke-primary-40" strokeWidth={GEOMETRY.dashedLine} strokeDasharray={GEOMETRY.dash} /> : null}
            {path ? (
              <path
                data-line
                d={path}
                fill="none"
                className={curve === 'step' ? 'stroke-primary-30' : 'stroke-primary-60'}
                strokeWidth={curve === 'step' ? GEOMETRY.stepBase : GEOMETRY.line}
                strokeLinejoin="round"
              />
            ) : null}
            {holds.map((d, i) => (
              <path key={i} data-hold d={d} fill="none" className="stroke-primary-60" strokeWidth={GEOMETRY.line} strokeLinecap="round" />
            ))}
            {dashed ? <path data-dashed d={dashed} fill="none" className="stroke-primary-40" strokeWidth={GEOMETRY.dashedLine} strokeDasharray={GEOMETRY.dash} /> : null}
            {points.map((p, i) =>
              p.id === recordId ? null : (
                <circle
                  key={p.id}
                  data-dot
                  cx={px[i]}
                  cy={py[i]}
                  r={p.id === latestId ? GEOMETRY.dotLatest : GEOMETRY.dot}
                  className={p.id === latestId ? 'fill-primary' : 'fill-primary-80'}
                />
              ),
            )}
            {points.map((p, i) => (p.id === recordId ? <circle key={p.id} data-record cx={px[i]} cy={py[i]} r={GEOMETRY.dotRecord} className="fill-accent" /> : null))}
          </g>

          {points.length > 0 ? (
            <>
              <line ref={guideRef} x1={0} x2={0} y1={plotTop} y2={plotBottom} className="stroke-primary-40" strokeWidth={GEOMETRY.guide} />
              <circle ref={ringRef} cx={0} cy={0} r={GEOMETRY.selectionRing} fill="none" className="stroke-primary-text" strokeWidth={GEOMETRY.selectionStroke} />
            </>
          ) : null}
        </svg>
      ) : null}
    </div>
  )
}

/** Step chart for sparse values that hold until the next entry (body weight, spec 07 §4.9, B2). */
export const StepChart = (props: Omit<LineChartProps, 'curve'>) => <LineChart {...props} curve="step" />
