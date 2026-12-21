import { useRef, type ReactNode } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { BarChart, HBarList, type Bar, type HBar } from '../../components/BarChart'
import { EmptyValue } from '../../components/EmptyValue'
import { ProgressRing } from '../../components/ProgressRing'
import { formatNumber } from '../../lib/format'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { previousText, recordHeadline } from '../progress/records'
import { formatVolume } from '../workouts/summary'
import { addDays, dayMonth, shortDate } from '../workouts/week'
import { goalMet, goalWeeksInLastFour, metInLastFour, thisWeekCount, type CrewRow } from './crew'
import type { CrewDay, CrewRecord } from './crewMember'

/**
 * A block of the member sheet. Blocks mount when their data is there, so parts that arrive later
 * (from crew_member) reveal when they arrive. Reduced motion: the whole block fades in (CW7).
 */
export function Block({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  useGSAP(
    () => {
      if (reduced && ref.current) gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [reduced], scope: ref },
  )
  return (
    <section ref={ref} className="flex flex-col gap-3">
      <h2 className="type-label text-text-mid">{label}</h2>
      {hint ? <p className="type-body-s -mt-2 text-text-low">{hint}</p> : null}
      {children}
    </section>
  )
}

/** Sets and kg lifted as a tile; a value of 0 is the dash (spec 08 §4.0). */
function StatTile({ label, value, format }: { label: string; value: number; format?: (n: number) => string }) {
  return (
    <div className="min-w-0">
      <p className="type-display-s tabular text-text-hi">{value > 0 ? (format ? format(value) : formatNumber(value)) : <EmptyValue />}</p>
      <p className="type-label-s text-text-mid">{label}</p>
    </div>
  )
}

export function ThisWeekBlock({ row }: { row: CrewRow }) {
  const count = thisWeekCount(row)
  const goal = row.week_goals?.[0] ?? null
  return (
    <Block label="THIS WEEK">
      <div className="flex items-center gap-4">
        {goal !== null ? (
          <ProgressRing size="m" value={count / goal} valueText={`${count} of ${goal} workouts this week`}>
            <span className="type-display-m tabular">
              {count}/{goal}
            </span>
          </ProgressRing>
        ) : (
          <div className="flex flex-col">
            <p className="type-display-m tabular text-text-hi">{count > 0 ? count : <EmptyValue />}</p>
            <p className="type-label text-text-mid">{count === 1 ? 'WORKOUT' : 'WORKOUTS'}</p>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {goal !== null ? <p className="type-body-m text-text-hi">{goalMet(row) ? 'Goal met' : `Goal: ${goal} a week`}</p> : null}
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="SETS" value={row.week_sets ?? 0} />
            <StatTile label="KG LIFTED" value={Math.round(row.week_lifted_kg ?? 0)} format={formatVolume} />
          </div>
        </div>
      </div>
    </Block>
  )
}

export function DaysBlock({ days, groupLabel }: { days: readonly CrewDay[]; groupLabel: (key: string) => string }) {
  if (days.length === 0) return null
  return (
    <Block label="DAYS">
      <ul className="flex flex-col">
        {days.map((day) => {
          const groups = day.muscleGroups.slice(0, 3).map(groupLabel)
          const parts = [
            day.workouts > 1 ? `${day.workouts} workouts` : null,
            groups.length > 0 ? groups.join(', ') : null,
            `${day.sets} ${day.sets === 1 ? 'set' : 'sets'}`,
            day.liftedKg > 0 ? `${formatVolume(day.liftedKg)} kg` : null,
          ].filter((p): p is string => p !== null)
          return (
            <li key={day.date} className="flex min-h-12 flex-col justify-center py-1">
              <span className="type-label text-text-mid">{shortDate(day.date).toUpperCase()}</span>
              <span className="type-body-m text-text-hi">{parts.join(' · ')}</span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

/** 12 weeks of bars (oldest left) with the goal line, and "goal met in x of the last 4 weeks". */
export function WeeksBlock({ row, weekStart }: { row: CrewRow; weekStart: string }) {
  const counts = row.week_counts ?? []
  const goals = row.week_goals ?? []
  const bars: Bar[] = counts
    .map((count, i) => ({ key: addDays(weekStart, -7 * i), value: count ?? 0, empty: count === null, current: i === 0, goal: count === null ? null : (goals[i] ?? null) }))
    .reverse()
  const max = Math.max(3, ...bars.map((b) => Math.max(b.value, b.goal ?? 0)))
  const played = counts.filter((c): c is number => c !== null)
  const average = played.length > 0 ? Math.round((played.reduce((a, b) => a + b, 0) / played.length) * 10) / 10 : 0
  const met = metInLastFour(row)
  const summary = `${played.length} weeks: ${formatNumber(average)} workouts a week on average${met > 0 ? `, goal met in ${met} of the last ${goalWeeksInLastFour(row)} weeks` : ''}`
  return (
    <Block label="LAST 12 WEEKS">
      <BarChart bars={bars} max={max} ariaLabel="" reveal leftLabel={dayMonth(bars[0]?.key ?? weekStart).toUpperCase()} rightLabel="THIS WEEK" />
      <p className="sr-only">{summary}.</p>
      {met > 0 ? (
        <p className="type-body-s text-text-mid">
          Goal met in {met} of the last {goalWeeksInLastFour(row)} weeks.
        </p>
      ) : null}
    </Block>
  )
}

export function MuscleBlock({ sets, groupLabel }: { sets: readonly { muscleGroup: string | null; sets: number }[]; groupLabel: (key: string) => string }) {
  const rows: HBar[] = sets.filter((s) => s.sets > 0).map((s) => ({ key: s.muscleGroup ?? 'other', label: s.muscleGroup ? groupLabel(s.muscleGroup) : 'Other', value: s.sets, text: String(s.sets) }))
  if (rows.length === 0) return null
  const max = Math.max(10, ...rows.map((r) => r.value))
  return (
    <Block label="MUSCLE GROUPS" hint="Sets this week, main muscle group per exercise.">
      <HBarList rows={rows} max={max} reveal />
    </Block>
  )
}

export function RecordsBlock({ records, today }: { records: readonly CrewRecord[]; today: string }) {
  const listRef = useRef<HTMLUListElement>(null)
  const reduced = useReducedMotion()

  // CW7: rows rise in a short non-uniform stagger, the NEW badge pops after its row
  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-record]', listRef.current ?? undefined)
      if (reduced || items.length === 0) return
      const { recordDelays, prScale } = sequence.progress
      items.forEach((item, i) => {
        const delay = recordDelays[Math.min(i, recordDelays.length - 1)] ?? 0
        gsap.fromTo(item, { opacity: 0, y: sequence.crew.recordY }, { opacity: 1, y: 0, duration: duration.base, delay, ease: ease.snappy, clearProps: 'opacity,transform' })
        const badge = item.querySelector('[data-badge]')
        if (badge) gsap.fromTo(badge, { opacity: 0, scale: prScale }, { opacity: 1, scale: 1, duration: duration.base, delay, ease: ease.bouncy })
      })
    },
    { scope: listRef },
  )

  if (records.length === 0) return null
    return (
    <Block label="RECENT RECORDS">
      <ul ref={listRef} className="flex flex-col">
        {records.map((record, i) => {
          const isNew = i === 0 && record.date >= addDays(today, -6)
          const was = previousText(record.prType, record.previous)
          const name = record.exerciseName ?? 'Own exercise'
          const headline = recordHeadline({ type: record.prType, value: record.value, reps: record.reps })
          return (
            <li
              key={`${record.date}|${record.exerciseName ?? 'own'}|${record.prType}|${i}`}
              data-record
              className="flex min-h-14 items-center justify-between gap-3 py-1"
            >
              <span className="flex min-w-0 flex-col">
                <span className="type-title-s truncate text-text-hi">{name}</span>
                <span className="type-body-s text-text-low">
                  {headline} · {shortDate(record.date)}
                  {was ? ` ${was}` : ''}
                  {isNew ? <span className="sr-only">, new record</span> : null}
                </span>
              </span>
              {isNew ? (
                <span data-badge aria-hidden="true" className="type-label-s shrink-0 rounded-xs bg-accent px-2 py-0.5 text-accent-ink">
                  NEW
                </span>
              ) : (
                <span aria-hidden="true" className="type-label-s shrink-0 rounded-xs border border-text-hi px-1 text-text-hi">
                  PR
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
