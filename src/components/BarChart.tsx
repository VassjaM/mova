import { useRef } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'

/** Height of the vertical chart in px (spec 07 §4.12 A). */
export const CHART_H = 96

export interface Bar {
  key: string
  value: number
  /** Weeks before the account existed: nothing is drawn. */
  empty?: boolean
  /** The current period, drawn in the full primary color. */
  current?: boolean
  /** Step goal of this slot; null = no line here. */
  goal?: number | null
}

interface BarChartProps {
  bars: readonly Bar[]
  max: number
  ariaLabel: string
  /** First reveal (D1): bars grow from the baseline in a stagger. Later changes tween (D2). */
  reveal: boolean
  leftLabel: string
  rightLabel: string
}

/** Vertical bars with an optional dashed goal step line. Bars are scaled divs (compositor only). */
export function BarChart({ bars, max, ariaLabel, reveal, leftLabel, rightLabel }: BarChartProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const shown = useRef<number[] | null>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      const els = gsap.utils.toArray<HTMLElement>('[data-bar]', root)
      const line = root.querySelector('[data-goal-line]')
      const targets = bars.map((b) => (b.empty ? 0 : b.value === 0 ? 0 : b.value / max))
      const previous = shown.current
      shown.current = targets
      if (reduced) {
        gsap.set(els, { scaleY: (i: number) => targets[i] })
        if (line) gsap.set(line, { opacity: 1 })
        return
      }
      if (previous === null && reveal) {
        gsap.fromTo(els, { scaleY: 0 }, { scaleY: (i: number) => targets[i], duration: duration.base, ease: ease.snappy, stagger: sequence.progress.barStagger, delay: sequence.progress.barsAfter })
        if (line) gsap.fromTo(line, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, delay: sequence.progress.barsAfter + bars.length * sequence.progress.barStagger + duration.base })
        return
      }
      // D2: old value to new value
      gsap.to(els, { scaleY: (i: number) => targets[i], duration: duration.base, ease: ease.soft })
      if (line) gsap.set(line, { opacity: 1 })
    },
    { dependencies: [bars, max, reveal, reduced], scope: rootRef, revertOnUpdate: false },
  )

  // Goal line as one path in bar units; the stroke stays 1 px whatever the width
  const width = bars.length
  let path = ''
  let last: number | null = null
  bars.forEach((b, i) => {
    if (b.goal == null || b.empty) {
      last = null
      return
    }
    const y = CHART_H - (b.goal / max) * CHART_H
    path += last === null ? `M${i} ${y} H${i + 1}` : `L${i} ${y} H${i + 1}`
    last = y
  })

  return (
    <div ref={rootRef} role={ariaLabel ? "img" : undefined} aria-label={ariaLabel || undefined} aria-hidden={ariaLabel ? undefined : true} className="flex flex-col gap-1">
      <div className="relative" style={{ height: CHART_H }}>
        <div className="absolute inset-0 flex gap-1">
          {bars.map((b) => (
            <div key={b.key} className="relative h-full flex-1">
              {!b.empty && b.value === 0 ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary-20" /> : null}
              {!b.empty && b.value > 0 ? (
                <div data-bar className={`absolute inset-0 origin-bottom rounded-t-xs ${b.current ? 'bg-primary' : 'bg-primary-60'}`} style={{ transform: 'scaleY(0)' }} />
              ) : (
                <span data-bar className="hidden" />
              )}
            </div>
          ))}
        </div>
        {path ? (
          <svg data-goal-line className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${width} ${CHART_H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={path} fill="none" stroke="var(--primary-50)" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : null}
      </div>
      <div className="type-label-s flex justify-between text-text-low" aria-hidden="true">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  )
}

export interface HBar {
  key: string
  label: string
  value: number
  text: string
}

/** Horizontal bar list (dashboard C): the fill is a scaleX div, so a view toggle tweens (D2). */
export function HBarList({ rows, max, reveal }: { rows: readonly HBar[]; max: number; reveal: boolean }) {
  const rootRef = useRef<HTMLUListElement>(null)
  const reduced = useReducedMotion()
  const shown = useRef(false)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      const fills = gsap.utils.toArray<HTMLElement>('[data-fill]', root)
      const targets = rows.map((r) => r.value / max)
      const first = !shown.current
      shown.current = true
      if (reduced) return void gsap.set(fills, { scaleX: (i: number) => targets[i] })
      if (first && reveal) {
        gsap.fromTo(fills, { scaleX: 0 }, { scaleX: (i: number) => targets[i], duration: duration.base, ease: ease.snappy, stagger: sequence.progress.rowStagger, delay: sequence.progress.barsAfter })
        return
      }
      gsap.to(fills, { scaleX: (i: number) => targets[i], duration: duration.base, ease: ease.soft })
    },
    { dependencies: [rows, max, reveal, reduced], scope: rootRef, revertOnUpdate: false },
  )

  return (
    <ul ref={rootRef} className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3">
          <span className="type-body-m w-24 shrink-0 truncate text-text-hi">{r.label}</span>
          <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-primary-20" aria-hidden="true">
            <span data-fill className="absolute inset-0 origin-left rounded-full bg-primary-70" style={{ transform: 'scaleX(0)' }} />
          </span>
          <span className="type-label tabular w-8 shrink-0 text-right text-text-hi">{r.text}</span>
        </li>
      ))}
    </ul>
  )
}
