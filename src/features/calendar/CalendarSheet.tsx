import { useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import type { TabId } from '../../app/tabs'
import { Button } from '../../components/Button'
import { useSignedIn } from '../auth/useAuth'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { useOutbox } from '../workouts/outbox'
import { useToday } from '../workouts/useToday'
import { weekStartOf } from '../workouts/week'
import { addMonths, dayCounts, monthGrid, monthOf, monthTitle, parseMonth, weekState, type WeekState } from './calendar'
import { CalendarGrid, type GridHandle } from './CalendarGrid'
import { useCalendarMonth } from './useCalendarMonth'
import { WeekDetail } from './WeekDetail'

/** How far back the calendar reaches. The account's age is no bound: every account is young, and a bound at its first month left nothing to switch to. */
const MONTHS_BACK = 12

/** Training calendar (spec 07 §4.11): month grid, goal bands, the selected day's workouts. */
export function CalendarSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const today = useToday()
  const [search, setSearch] = useSearchParams()
  const location = useLocation()
  const current = monthOf(today)
  const first = addMonths(current, -MONTHS_BACK)
  const requested = parseMonth(search.get('m')) ?? current
  const month = requested > current ? current : requested < first ? first : requested
  const [selected, setSelected] = useState(() => (month === current ? today : `${month}-01`))
  const gridRef = useRef<GridHandle>(null)

  const goals = useWeeklyGoal(userId)
  const allOutbox = useOutbox()
  const outbox = useMemo(() => allOutbox.filter((i) => i.userId === userId && i.status === 'pending'), [allOutbox, userId])
  const data = useCalendarMonth(userId, month, month === current)

  const counts = useMemo(
    () => dayCounts((data.rows ?? []).map((r) => r.workout_date), outbox.map((i) => i.payload.workout_date)),
    [data.rows, outbox],
  )
  const weeks = useMemo(() => {
    const map = new Map<string, WeekState>()
    for (const row of monthGrid(month).rows) map.set(row.weekStart, weekState(row.weekStart, counts, goals.rows))
    return map
  }, [month, counts, goals.rows])

  const setMonth = (next: string) => {
    // Keep the history state: it tells the sheet it was opened in-app (close = back, not a new entry)
    setSearch({ m: next }, { replace: true, state: location.state })
    setSelected(next === current ? today : `${next}-01`)
  }
  const selectedWeek = weeks.get(weekStartOf(selected)) ?? weekState(weekStartOf(selected), counts, goals.rows)

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" aria-label="Previous month" disabled={month <= first} onClick={() => gridRef.current?.go(addMonths(month, -1))}>
          ‹
        </Button>
        <h2 className="type-display-s text-text-hi" aria-live="polite">
          {monthTitle(month)}
        </h2>
        <Button variant="ghost" size="icon" aria-label="Next month" disabled={month >= current} onClick={() => gridRef.current?.go(addMonths(month, 1))}>
          ›
        </Button>
      </div>

      {/* On error the dates stay visible (empty), the message sits below */}
      <CalendarGrid
        ref={gridRef}
        month={month}
        first={first}
        last={current}
        today={today}
        counts={counts}
        weeks={weeks}
        selected={selected}
        onSelect={setSelected}
        onChange={setMonth}
        revealKey={data.status === 'ready' ? month : null}
      />

      {data.status === 'error' && !data.rows ? (
        <div className="flex flex-col items-start gap-3">
          <p className="type-body-m text-text-mid">Can't load this month. Check your connection.</p>
          <Button variant="secondary" size="m" onClick={data.retry}>
            TRY AGAIN
          </Button>
        </div>
      ) : null}

      <ul className="type-body-s flex flex-wrap items-center gap-x-4 gap-y-1 text-text-low" aria-label="Legend">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-3 w-6 rounded-full bg-primary-20" />
          Goal met
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          Trained
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
          2+ workouts
        </li>
      </ul>

      {month !== current ? (
        <div>
          <Button variant="secondary" size="s" onClick={() => gridRef.current?.go(current)}>
            TODAY
          </Button>
        </div>
      ) : null}

      <WeekDetail date={selected} week={selectedWeek} rows={data.rows ?? []} pending={outbox} search={`?m=${month}`} />
    </div>
  )
}
