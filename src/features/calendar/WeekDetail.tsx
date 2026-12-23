import { useShell } from '../../app/ShellContext'
import { cardioMeta, cardioPartsOfRow } from '../cardio/meta'
import { formatVolume } from '../workouts/summary'
import { titleOfRow } from '../workouts/useRecentWorkouts'
import type { OutboxItem } from '../workouts/outbox'
import { useToday } from '../workouts/useToday'
import { isoWeek, longDate, weekStartOf } from '../workouts/week'
import { pastWeekNote, ringNote } from '../goals/goal'
import { weekRange, type WeekState } from './calendar'
import type { CalendarRow } from './useCalendarMonth'

interface Props {
  date: string
  week: WeekState
  rows: readonly CalendarRow[]
  pending: readonly OutboxItem[]
  /** `?m=` of the sheet, so "‹ CALENDAR" returns to the same month. */
  search: string
}

/** Week line and the workouts of the selected day (spec 07 §4.11). */
export function WeekDetail({ date, week, rows, pending, search }: Props) {
  const { openSheet } = useShell()
  const day = rows.filter((r) => r.workout_date === date)
  const queued = pending.filter((p) => p.payload.workout_date === date)
  const today = useToday()
  const isCurrent = week.weekStart === weekStartOf(today)
  const n = `${week.count} ${week.count === 1 ? 'workout' : 'workouts'}`
  // Past missed weeks show the plain count only, never "2 of 3" (Q3)
  const line =
    week.count === 0
      ? 'No workouts this week.'
      : isCurrent && week.goal !== null && !week.met
        ? `${n} so far · goal ${week.goal}`
        : week.met
          ? `${n} · goal met`
          : n
  const note = isCurrent ? ringNote(week.change) : pastWeekNote(week.change)
  return (
    <section className="flex flex-col gap-3" aria-label="Selected day" aria-live="polite">
      <p className="type-label text-text-mid">
        WEEK {isoWeek(week.weekStart).week} · {weekRange(week.weekStart)}
      </p>
      <div className="flex flex-col gap-1">
        <p className="type-body-m text-text-hi">{line}</p>
        {note ? <p className="type-body-s text-text-low">{note}</p> : null}
      </div>
      <h2 className="type-display-s text-text-hi">{longDate(date)}</h2>
      {day.length === 0 && queued.length === 0 ? <p className="type-body-m text-text-mid">No workout this day.</p> : null}
      {queued.map((item) => (
        <p key={item.payload.id} className="type-body-m text-text-mid">
          {item.title} · not uploaded yet
        </p>
      ))}
      {day.map((row) => (
        <button
          key={row.id}
          type="button"
          onClick={() => openSheet('workout', row.id, { from: { sheet: 'calendar', search } })}
          className="pressable row-hover flex min-h-14 w-full flex-col items-start justify-center rounded-m border-b border-line px-1 text-left"
        >
          <span className="type-title-s text-text-hi">{titleOfRow(row)}</span>
          <span className="type-body-s tabular text-text-low">
            {[
              row.set_count > 0 ? `${row.set_count} ${row.set_count === 1 ? 'set' : 'sets'}` : '',
              row.volume_kg > 0 ? `${formatVolume(row.volume_kg)} kg` : '',
              cardioMeta(cardioPartsOfRow(row.cardio), row.set_count === 0),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </button>
      ))}
    </section>
  )
}
