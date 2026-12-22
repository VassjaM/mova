import { useRef, type ReactNode } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { BarChart, HBarList, type Bar, type HBar } from '../../components/BarChart'
import { EmptyValue } from '../../components/EmptyValue'
import { ProgressRing } from '../../components/ProgressRing'
import { formatNumber } from '../../lib/format'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { previousText, recordHeadline } from '../progress/records'
import { formatDistance, formatEntryTime, formatTotalTime } from '../cardio/format'
import { cardioMeta, type CardioPart } from '../cardio/meta'
import type { CardioMetric } from '../exercises/types'
import { formatVolume } from '../workouts/summary'
import { addDays, dayMonth, shortDate } from '../workouts/week'
import { goalMet, goalWeeksInLastFour, metInLastFour, thisWeekCount, type CrewRow } from './crew'
import type { CrewCardio, CrewDay, CrewRecord } from './crewMember'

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

const OWN_ACTIVITY = 'Own activity'

/** Distances of these global activities are in metres; the record rows carry no metric, so the name decides. */
const METRE_ACTIVITIES = new Set(['Swimming', 'Rowing machine'])
const recordMetric = (name: string | null): CardioMetric => (name !== null && METRE_ACTIVITIES.has(name) ? 'm_pace100' : 'km_pace')

const partOf = (c: CrewCardio): CardioPart => ({ name: c.exerciseName ?? OWN_ACTIVITY, metric: c.metric, entries: c.entries, distanceM: c.distanceM, durationSec: c.durationSec })

/** Cardio part of a day row: "Running 5.2 km" / "25 min cardio"; a cardio-only day "Running 5.20 km · 28 min". */
function dayCardioText(cardio: readonly CrewCardio[], cardioOnly: boolean): string {
  const parts = cardio.map(partOf)
  const text = cardioMeta(parts, cardioOnly)
  return cardioOnly && parts.length === 1 ? `${parts[0].name} ${text}` : text
}

/** Wording of a record by type and kind (spec 12 F1): hold vs time, distance. Others keep the shared wording. */
function recordText(record: CrewRecord): { headline: string; was: string } {
  const metric = recordMetric(record.exerciseName)
  if (record.prType === 'distance') {
    return {
      headline: `Longest ${formatDistance(record.value, metric)}`,
      was: record.previous === null ? '' : `(was ${formatDistance(record.previous, metric).replace(/ (km|m)$/, '')})`,
    }
  }
  if (record.prType === 'duration' && record.kind === 'cardio') {
    return { headline: `Longest time ${formatEntryTime(record.value)}`, was: record.previous === null ? '' : `(was ${formatEntryTime(record.previous)})` }
  }
  const type = record.prType as Exclude<CrewRecord['prType'], 'distance'>
  return { headline: recordHeadline({ type, value: record.value, reps: record.reps }), was: previousText(type, record.previous) }
}

export function ThisWeekBlock({ row }: { row: CrewRow }) {
  const count = thisWeekCount(row)
  // The CARDIO tile needs cardio somewhere in the 12-week array (spec 12 §6.6)
  const hasCardio = (row.week_cardio_sec ?? []).some((s) => (s ?? 0) > 0)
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
          <div className={hasCardio ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-3'}>
            <StatTile label="SETS" value={row.week_sets ?? 0} />
            <StatTile label="KG LIFTED" value={Math.round(row.week_lifted_kg ?? 0)} format={formatVolume} />
            {hasCardio ? <StatTile label="CARDIO" value={row.week_cardio_sec?.[0] ?? 0} format={(s) => formatTotalTime(s)} /> : null}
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
          const cardioOnly = day.cardio.length > 0 && day.sets === 0
          const parts = [
            day.workouts > 1 ? `${day.workouts} workouts` : null,
            groups.length > 0 ? groups.join(', ') : null,
            cardioOnly ? null : `${day.sets} ${day.sets === 1 ? 'set' : 'sets'}`,
            day.liftedKg > 0 ? `${formatVolume(day.liftedKg)} kg` : null,
            day.cardio.length > 0 ? dayCardioText(day.cardio, cardioOnly) : null,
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

/** CARDIO this week per activity (spec 12 §6.6): entries, distance and time; never summed across activities, not pressable. */
export function CardioBlock({ cardio }: { cardio: readonly CrewCardio[] }) {
  if (cardio.length === 0) return null
  return (
    <Block label="CARDIO">
      <ul className="flex flex-col">
        {cardio.map((c, i) => (
          <li key={`${c.exerciseName ?? 'own'}|${i}`} className="flex min-h-12 items-center justify-between gap-3 py-1">
            <span className="type-body-m min-w-0 truncate text-text-hi">{c.exerciseName ?? OWN_ACTIVITY}</span>
            <span className="type-body-m tabular shrink-0 text-text-hi">
              {c.entries}× · {c.distanceM ? `${formatDistance(c.distanceM, c.metric, 'total')} · ` : ''}
              {formatTotalTime(c.durationSec, true)}
            </span>
          </li>
        ))}
      </ul>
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
          const { headline, was } = recordText(record)
          const name = record.exerciseName ?? (record.kind === 'cardio' ? OWN_ACTIVITY : 'Own exercise')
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
