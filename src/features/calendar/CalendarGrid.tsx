import { useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import {
  AXIS_LOCK_PX,
  AXIS_MAX_ANGLE_DEG,
  COMMIT_RATIO,
  EDGE_ZONE,
  FLICK_VELOCITY,
  createVelocityTracker,
} from '../../animations/gesture'
import { settleDuration } from '../../animations/gesture'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { addDays, longDate } from '../workouts/week'
import { addMonths, dayState, monthGrid, monthOf, monthTitle, type WeekState } from './calendar'

/** Calendar geometry in px (spec 07 §4.11). */
const CELL_H = 48
const DISC = 32
const RING = 38
const RING_STROKE = 1.5
const BAND_INSET = 4
const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const BAND_HIDDEN = 'inset(0 100% 0 0 round 9999px)'
const BAND_SHOWN = 'inset(0 0 0 0 round 9999px)'

export interface GridHandle {
  /** Goes to another month with the K2 transition (button, key, TODAY). */
  go(target: string): void
  /** Moves keyboard focus to a day once the grid shows it. */
  focusDate(date: string): void
}

interface Props {
  ref?: Ref<GridHandle>
  /** The displayed month, 'YYYY-MM'. */
  month: string
  first: string
  last: string
  today: string
  counts: ReadonlyMap<string, number>
  weeks: ReadonlyMap<string, WeekState>
  selected: string
  onSelect: (date: string) => void
  /** Asks the sheet to display another month (after the out animation). */
  onChange: (month: string) => void
  /** Set when data of a month arrived for the first time in this visit: K1 plays. */
  revealKey: string | null
}

/** Month grid (spec 07 §4.11): discs, goal bands, swipe, keyboard, K1-K4. Gold marks days with 2+ workouts. */
export function CalendarGrid({ ref, month, first, last, today, counts, weeks, selected, onSelect, onChange, revealKey }: Props) {
  const reduced = useReducedMotion()
  const gridRef = useRef<HTMLDivElement>(null)
  const grid = monthGrid(month)
  const [focusDay, setFocusDay] = useState(selected)
  // After a month switch the focused day belongs to another month: Tab still needs one stop in the grid
  const inGrid = (date: string) => monthOf(date) === month
  const tabDay = inGrid(focusDay) ? focusDay : inGrid(selected) ? selected : `${month}-01`
  const pendingFocus = useRef<string | null>(null)
  const incoming = useRef<1 | -1 | 0>(0)
  const busy = useRef(false)

  // ---- K2: out, then the sheet swaps the month, then in ----
  const go = (target: string, fromX = 0, velocity = 0) => {
    const root = gridRef.current
    if (!root || target === month || busy.current) return
    if (target < first || target > last) return
    busy.current = true
    const dir: 1 | -1 = target > month ? 1 : -1
    incoming.current = dir
    const commit = () => onChange(target)
    if (reduced) {
      gsap.to(root, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: commit })
      return
    }
    // Earlier month leaves to the right (the grid slides left to right), later to the left
    if (fromX !== 0) {
      // A swipe keeps moving the way the finger threw it (no travel back to the centre), at the release speed
      const to = -dir * sequence.progress.swipeExit * (root.getBoundingClientRect().width || 1)
      gsap.fromTo(root, { x: fromX }, { x: to, opacity: 0, duration: settleDuration(to - fromX, velocity, 0, duration.fast), ease: ease.snappy, onComplete: commit })
      return
    }
    gsap.fromTo(root, { x: 0 }, { x: -dir * sequence.progress.calendarShift, opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: commit })
  }

  useImperativeHandle(ref, () => ({
    go: (target) => go(target),
    focusDate: (date) => {
      pendingFocus.current = date
      setFocusDay(date)
    },
  }))

  // The new month is in: slide / fade it in (K2 "in"), then restore focus when asked
  const shownMonth = useRef(month)
  useLayoutEffect(() => {
    if (shownMonth.current === month) return
    shownMonth.current = month
    const root = gridRef.current
    const dir = incoming.current
    incoming.current = 0
    if (root) {
      if (reduced) gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, onComplete: () => void (busy.current = false) })
      else
        gsap.fromTo(
          root,
          { x: dir * sequence.progress.calendarShift, opacity: 0 },
          { x: 0, opacity: 1, duration: duration.base, ease: ease.snappy, clearProps: 'transform,opacity', onComplete: () => void (busy.current = false) },
        )
    } else busy.current = false
    if (pendingFocus.current) {
      root?.querySelector<HTMLElement>(`[data-date="${pendingFocus.current}"]`)?.focus({ preventScroll: true })
      pendingFocus.current = null
    }
  }, [month, reduced])

  // ---- K1: discs rise, then the goal band draws, row by row ----
  const revealed = useRef(new Set<string>())
  useGSAP(
    () => {
      const root = gridRef.current
      if (!root || !revealKey || revealed.current.has(revealKey)) return
      revealed.current.add(revealKey)
      const rows = root.querySelectorAll<HTMLElement>('[data-row]')
      rows.forEach((row, i) => {
        const discs = row.querySelectorAll('[data-disc]')
        const band = row.querySelector('[data-band]')
        if (reduced) {
          gsap.fromTo([...discs, ...(band ? [band] : [])], { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
          return
        }
        const delay = sequence.progress.calendarRowDelays[Math.min(i, sequence.progress.calendarRowDelays.length - 1)]
        gsap.fromTo(discs, { opacity: 0, scale: sequence.progress.discScale, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: duration.base, delay, ease: ease.snappy, clearProps: 'transform' })
        if (band) gsap.fromTo(band, { clipPath: BAND_HIDDEN }, { clipPath: BAND_SHOWN, duration: duration.base, delay: delay + sequence.progress.bandAfter, ease: ease.snappy, clearProps: 'clipPath' })
      })
    },
    { dependencies: [revealKey, reduced], scope: gridRef, revertOnUpdate: false },
  )

  // ---- K4: the selection outline fades in ----
  const lastSelected = useRef(selected)
  useGSAP(
    () => {
      if (lastSelected.current === selected) return
      lastSelected.current = selected
      const outline = gridRef.current?.querySelector('[data-selected]')
      if (outline) gsap.fromTo(outline, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [selected], scope: gridRef, revertOnUpdate: false },
  )

  // ---- K3: month swipe ----
  const drag = useRef<{ id: number; x0: number; y0: number; mode: 'pending' | 'swipe' | 'scroll'; dx: number } | null>(null)
  const tracker = useRef(createVelocityTracker())
  const canGo = (dir: 1 | -1) => {
    const target = addMonths(month, dir)
    return target >= first && target <= last
  }
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || !event.isPrimary || busy.current) return
    if (event.clientX < EDGE_ZONE || event.clientX > window.innerWidth - EDGE_ZONE) return
    drag.current = { id: event.pointerId, x0: event.clientX, y0: event.clientY, mode: 'pending', dx: 0 }
    tracker.current.reset()
    tracker.current.add(event.clientX, event.timeStamp)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.x0
    const dy = event.clientY - d.y0
    if (d.mode === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_PX) return
      d.mode = Math.abs(dx) > Math.abs(dy) && Math.abs(dy) <= Math.abs(dx) * ANGLE_TAN ? 'swipe' : 'scroll'
      if (d.mode === 'swipe') event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (d.mode !== 'swipe') return
    d.dx = dx
    tracker.current.add(event.clientX, event.timeStamp)
    // Reduced motion: the grid does not follow the finger (spec 07 K3)
    if (reduced) return
    const dir: 1 | -1 = dx < 0 ? 1 : -1
    gsap.set(gridRef.current, { x: canGo(dir) ? dx : dx * sequence.progress.swipeDamping })
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    if (d.mode !== 'swipe') return
    const root = gridRef.current
    const width = root?.getBoundingClientRect().width || 1
    const velocity = tracker.current.velocity(event.timeStamp)
    const dir: 1 | -1 = d.dx < 0 ? 1 : -1
    const commit = canGo(dir) && (Math.abs(d.dx) / width >= COMMIT_RATIO || Math.abs(velocity) >= FLICK_VELOCITY)
    if (commit) go(addMonths(month, dir), reduced ? 0 : d.dx, velocity)
    else if (root) gsap.to(root, { x: 0, duration: duration.base, ease: ease.snappy, clearProps: 'transform' })
  }

  // ---- keyboard: arrows move the focused day, PageUp / PageDown change the month ----
  const move = (date: string) => {
    if (date > today) return
    pendingFocus.current = date
    setFocusDay(date)
    if (monthOf(date) !== month) go(monthOf(date))
    else gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = focusDay
    const weekStart = addDays(current, -((new Date(`${current}T00:00:00Z`).getUTCDay() + 6) % 7))
    const next: Record<string, string> = {
      ArrowLeft: addDays(current, -1),
      ArrowRight: addDays(current, 1),
      ArrowUp: addDays(current, -7),
      ArrowDown: addDays(current, 7),
      Home: weekStart,
      End: addDays(weekStart, 6),
      PageUp: `${addMonths(monthOf(current), -1)}-${current.slice(8, 10)}`,
      PageDown: `${addMonths(monthOf(current), 1)}-${current.slice(8, 10)}`,
    }
    const target = next[event.key]
    if (!target) return
    event.preventDefault()
    if (target >= `${first}-01`) move(target > today ? today : target)
  }

  return (
    // overflow-x: clip: the swipe transform must never make the sheet body scroll sideways
    <div className="flex flex-col gap-1 overflow-x-clip">
      <div className="grid grid-cols-7" aria-hidden="true">
        {WEEKDAYS.map((day, i) => (
          <span key={i} className="type-label-s text-center text-text-low">
            {day}
          </span>
        ))}
      </div>
      <div
        ref={gridRef}
        role="grid"
        aria-label={monthTitle(month)}
        data-sheet-drag-ignore
        data-swipe-ignore
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: 'pan-y' }}
        className="flex flex-col select-none"
      >
        {grid.rows.map((row, rowIndex) => {
          const week = weeks.get(row.weekStart)
          const inMonth = row.days.map((d, i) => (d.inMonth ? i : -1)).filter((i) => i >= 0)
          const bandFrom = inMonth[0] ?? 0
          const bandTo = inMonth[inMonth.length - 1] ?? 6
          const rowLabel = `Week ${weekNumber(row.weekStart)}, ${week?.count ?? 0} ${week?.count === 1 ? 'workout' : 'workouts'}${week?.met ? ', goal met' : ''}`
          return (
            <div key={row.weekStart} role="row" aria-label={rowLabel} data-row={rowIndex} className="relative grid grid-cols-7" style={{ height: CELL_H }}>
              {week?.met ? (
                <span
                  aria-hidden="true"
                  data-band
                  className="absolute rounded-full bg-primary-20"
                  style={{ top: BAND_INSET, bottom: BAND_INSET, left: `${(bandFrom / 7) * 100}%`, width: `${((bandTo - bandFrom + 1) / 7) * 100}%` }}
                />
              ) : null}
              {row.days.map((day) => {
                if (!day.inMonth) return <span key={day.date} role="gridcell" aria-hidden="true" />
                const state = dayState(day.date, counts, today)
                const isSelected = day.date === selected
                const label = state.isFuture ? `${longDate(day.date)}` : `${longDate(day.date)}, ${state.count === 0 ? 'no workout' : `${state.count} ${state.count === 1 ? 'workout' : 'workouts'}`}`
                return (
                  <span key={day.date} role="gridcell" aria-selected={isSelected} aria-disabled={state.isFuture || undefined} className="relative grid place-items-center">
                    <button
                      type="button"
                      data-date={day.date}
                      aria-label={label}
                      tabIndex={day.date === tabDay ? 0 : -1}
                      disabled={state.isFuture}
                      onClick={() => {
                        setFocusDay(day.date)
                        onSelect(day.date)
                      }}
                      className="relative grid h-full w-full place-items-center rounded-s"
                    >
                      {state.count > 0 ? (
                        // 2+ workouts: the same disc in the accent gold (goal ring / PR colour)
                        <span aria-hidden="true" data-disc className={`absolute grid place-items-center rounded-full ${state.count > 1 ? 'bg-accent' : 'bg-primary'}`} style={{ width: DISC, height: DISC }}>
                          {/* Outer ring = non-colour cue for 2+ workouts (spec 01 §3.5) */}
                          {state.count > 1 ? <span className="absolute rounded-full" style={{ width: RING, height: RING, border: `${RING_STROKE}px solid var(--primary-60)` }} /> : null}
                        </span>
                      ) : null}
                      <span className={`type-label tabular relative ${state.count > 1 ? 'text-accent-ink' : state.count > 0 ? 'text-primary-ink' : state.isFuture ? 'text-text-low' : 'text-text-mid'}`}>{Number(day.date.slice(8, 10))}</span>
                      {/* Today: the selection ring at reduced strength (the full ring wins when today is selected) */}
                      {state.isToday && !isSelected ? <span aria-hidden="true" className="absolute inset-0 rounded-s outline-2 -outline-offset-2 outline-primary-50" /> : null}
                      {isSelected ? <span aria-hidden="true" data-selected className="absolute inset-0 rounded-s outline-2 -outline-offset-2 outline-primary-text" /> : null}
                    </button>
                  </span>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** ISO week number of a date (the grid's row label). */
function weekNumber(weekStart: string): number {
  const date = new Date(`${weekStart}T00:00:00Z`)
  const day = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - day + 3)
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))
  return 1 + Math.round((date.getTime() - firstThursday.getTime() - ((firstThursday.getUTCDay() + 6) % 7 - 3) * 86_400_000) / (7 * 86_400_000))
}
