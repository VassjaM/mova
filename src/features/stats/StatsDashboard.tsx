import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { whenSplashLeaving } from '../../app/splash'
import { useShell } from '../../app/ShellContext'
import { BarChart, HBarList, type Bar } from '../../components/BarChart'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { SegmentedControl } from '../../components/SegmentedControl'
import { formatNumber } from '../../lib/format'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { useSignedIn } from '../auth/useAuth'
import { cachedExerciseName, readCatalogCache } from '../exercises/catalog'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { bodyWeightAt, currentEntry, entryAt, formatKg, useBodyWeightLog } from '../profile/bodyWeight'
import { formatDistance, formatTotalTime, totalTimeParts } from '../cardio/format'
import { recordHeadline, type PrType } from '../progress/records'
import { useOutbox } from '../workouts/outbox'
import { formatVolume, setVolume } from '../workouts/summary'
import { useToday } from '../workouts/useToday'
import { addDays, dayMonth, weekStartOf } from '../workouts/week'
import { average, cardioActivityRows, mergePending, muscleRows, recordRows, rolling, weeklyCounts, WEEKS_SHOWN, type CardioWorkout, type PendingWorkout } from './stats'
import { markStatsRevealed, statsRevealed } from './reveal'
import { useStats } from './useStats'

type View = 'week' | 'avg'
const VIEWS = [
  { value: 'week', label: 'THIS WEEK' },
  { value: 'avg', label: '4-WEEK AVG' },
] as const

/** Stats dashboard on Me (spec 07 §4.12): consistency, last 4 weeks, muscle groups, records, body weight. */
export function StatsDashboard() {
  const { userId, profile } = useSignedIn()
  const { openSheet } = useShell()
  const today = useToday()
  const reduced = useReducedMotion()
  const stats = useStats(userId, today)
  const goals = useWeeklyGoal(userId)
  const outbox = useOutbox()
  const log = useBodyWeightLog(userId).entries
  const [view, setView] = useState<View>('week')
  const rootRef = useRef<HTMLElement>(null)
  const [reveal, setReveal] = useState(false)

  const catalog = readCatalogCache(userId)
  const currentWeek = weekStartOf(today)

  const merged = useMemo(() => {
    if (!stats.data) return null
    const byId = new Map((catalog?.rows ?? []).map((e) => [e.id, e]))
    const pending: PendingWorkout[] = outbox
      .filter((i) => i.userId === userId && i.status === 'pending')
      .map((i) => {
        const groupPerSet: (string | null)[] = []
        let volume = 0
        let cardioSec = 0
        // Same body weight the server uses for this date, so VOLUME does not jump after the upload (R07-N10)
        const bw = bodyWeightAt(log, i.payload.workout_date)
        for (const ex of i.payload.exercises) {
          const isCardio = byId.get(ex.exercise_id)?.kind === 'cardio'
          for (const s of ex.sets) {
            // a cardio entry is not a set and not a muscle group
            if (isCardio) {
              cardioSec += s.duration_sec ?? 0
              continue
            }
            groupPerSet.push(byId.get(ex.exercise_id)?.muscleGroup ?? null)
            volume += setVolume({ reps: s.reps, weightKg: s.weight_kg, addedWeightKg: s.added_weight_kg, durationSec: s.duration_sec }, bw)
          }
        }
        return { date: i.payload.workout_date, sets: groupPerSet.length, volume, groupPerSet, cardioSec }
      })
    return mergePending(stats.data.days, stats.data.muscleSets, pending)
  }, [stats.data, outbox, userId, catalog, log])

  const slots = useMemo(() => (merged ? weeklyCounts(merged.days, goals.rows, currentWeek, profile.created_at ?? null) : []), [merged, goals.rows, currentWeek, profile.created_at])
  const bars: Bar[] = useMemo(() => slots.map((s) => ({ key: s.weekStart, value: s.count, empty: s.empty, current: s.weekStart === currentWeek, goal: s.empty ? null : s.goal })), [slots, currentWeek])
  const barMax = Math.max(3, ...slots.map((s) => Math.max(s.count, s.goal ?? 0)))
  const avg = average(slots)
  const metWeeks = slots.filter((s) => s.met).length
  const win = useMemo(() => (merged ? rolling(merged.days, today) : null), [merged, today])
  const muscle = useMemo(() => (merged ? muscleRows(merged.muscleSets, catalog?.groups ?? [], currentWeek) : null), [merged, catalog, currentWeek])
  const muscleBars = useMemo(
    () => (muscle ? muscle.shown.map((r) => ({ key: r.key, label: r.label, value: view === 'week' ? r.thisWeek : r.avg4, text: formatNumber(view === 'week' ? r.thisWeek : r.avg4) })) : []),
    [muscle, view],
  )
  const records = useMemo(() => (stats.data ? recordRows(stats.data.records, today) : []), [stats.data, today])
  // F · CARDIO: saved cardio plus workouts still in the outbox
  const cardioRows = useMemo(() => {
    const byId = new Map((catalog?.rows ?? []).map((e) => [e.id, e]))
    const pending: CardioWorkout[] = outbox
      .filter((i) => i.userId === userId && i.status === 'pending')
      .map((i) => ({
        date: i.payload.workout_date,
        cardio: i.payload.exercises
          .filter((ex) => byId.get(ex.exercise_id)?.kind === 'cardio')
          .map((ex) => ({
            exercise_id: ex.exercise_id,
            name: byId.get(ex.exercise_id)?.name ?? 'Cardio',
            metric: byId.get(ex.exercise_id)?.cardioMetric ?? 'time',
            entries: ex.sets.length,
            distance_m: ex.sets.reduce((n, s) => n + (s.distance_m ?? 0), 0) || null,
            duration_sec: ex.sets.reduce((n, s) => n + (s.duration_sec ?? 0), 0),
          })),
      }))
      .filter((w) => w.cardio.length > 0)
    return cardioActivityRows([...(stats.data?.cardioWorkouts ?? []), ...pending], today)
  }, [stats.data, outbox, userId, catalog, today])
  const hasCardio = (merged?.days ?? []).some((d) => (d.cardio_sec ?? 0) > 0)
  const weight = currentEntry(log)
  const ago = weight ? entryAt(log, addDays(today, -91)) : null
  const hasWorkouts = (merged?.days.length ?? 0) > 0
  const byIdKind = (id: string) => catalog?.rows.find((e) => e.id === id)

  // D1: one entrance, only once the dashboard is on screen and has data
  const ready = stats.status === 'ready'
  useEffect(() => {
    const root = rootRef.current
    if (!root || !ready || statsRevealed()) return
    let cancelled = false
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        io.disconnect()
        void whenSplashLeaving().then(() => {
          if (cancelled || statsRevealed()) return
          markStatsRevealed()
          setReveal(true)
        })
      },
      { threshold: 0.2 },
    )
    io.observe(root)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [ready])

  const blocks = useRef<HTMLDivElement>(null)
  const played = useRef(false)
  useGSAP(
    () => {
      const els = blocks.current?.querySelectorAll<HTMLElement>('[data-block]')
      if (!els || els.length === 0 || !reveal || played.current) return
      played.current = true
      if (reduced) return void gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
      const { blockY, blockDelays } = sequence.progress
      els.forEach((el, i) => gsap.fromTo(el, { opacity: 0, y: blockY }, { opacity: 1, y: 0, duration: duration.base, delay: blockDelays[Math.min(i, blockDelays.length - 1)], ease: ease.snappy, clearProps: 'transform' }))
    },
    { dependencies: [reveal, reduced], scope: blocks },
  )

  // Hide the blocks until D1 starts, so they do not flash in their final state first
  const hidden = ready && !statsRevealed() && !reveal
  const hideStyle = hidden ? { opacity: 0 } : undefined

  // Container for the stats areas query (index.css); only from medium up, so phones get no containment
  return (
    <section ref={rootRef} aria-label="Stats" className="flex flex-col gap-3 medium:[container-type:inline-size]">
      <h2 className="type-display-s text-text-hi">STATS</h2>

      {stats.status === 'loading' ? (
        <div className="card-grid" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 rounded-m bg-surface-1" />
          ))}
        </div>
      ) : null}
      {stats.status === 'offline' ? (
        <div className="flex flex-col items-start gap-3">
          <p className="type-body-s text-text-mid">Can't load your stats. Check your connection.</p>
          <Button variant="secondary" size="m" onClick={stats.retry}>
            TRY AGAIN
          </Button>
        </div>
      ) : null}

      {ready && !hasWorkouts ? <p className="type-body-m text-text-mid">Your stats show up after your first workout.</p> : null}

      <div ref={blocks} className="card-grid">
        {ready && hasWorkouts && win && muscle ? (
          <>
            {/* A · CONSISTENCY */}
            <div data-block data-stat-area="a" style={hideStyle}>
              <Card
                pressable
                onClick={() => openSheet('calendar')}
                aria-label={`Consistency: ${avg} workouts per week over ${WEEKS_SHOWN} weeks${metWeeks > 0 ? `, goal met in ${metWeeks} weeks` : ''}. Open the calendar`}
              >
                <div className="flex flex-col gap-2">
                  <span className="type-label text-text-mid">CONSISTENCY</span>
                  <span className="type-body-s text-text-low">Workouts per week, last {WEEKS_SHOWN} weeks</span>
                  <p className="flex items-baseline gap-2">
                    <span className="type-display-m tabular text-text-hi">{formatNumber(avg)}</span>
                    <span className="type-label text-text-mid">PER WEEK</span>
                  </p>
                  {metWeeks > 0 ? (
                    <p className="type-body-s text-text-mid">
                      Goal met in {metWeeks} of the last {WEEKS_SHOWN} weeks.
                    </p>
                  ) : null}
                  <BarChart bars={bars} max={barMax} ariaLabel="" reveal={reveal} leftLabel={dayMonth(slots[0]?.weekStart ?? today).toUpperCase()} rightLabel="THIS WEEK" />
                </div>
              </Card>
            </div>

            {/* B · LAST 4 WEEKS */}
            <div data-block data-stat-area="b" style={hideStyle}>
              <Card>
                <div className="flex flex-col gap-3">
                  <span className="type-label text-text-mid">LAST 4 WEEKS</span>
                  <div className="grid grid-cols-3 gap-3">
                    <Tile label="WORKOUTS" now={win.now.workouts} before={win.before.workouts} reveal={reveal} />
                    <Tile label="SETS" now={win.now.sets} before={win.before.sets} reveal={reveal} />
                    <Tile label="VOLUME" now={win.now.volume} before={win.before.volume} unit="KG" reveal={reveal} />
                  </div>
                </div>
              </Card>
            </div>

            {/* F · CARDIO (after B, only with cardio in the last 12 weeks) */}
            {hasCardio ? (
              <div data-block data-stat-area="f" style={hideStyle}>
                <Card>
                  <div className="flex flex-col gap-2">
                    <span className="type-label text-text-mid">CARDIO · LAST 4 WEEKS</span>
                    <p className="flex items-baseline gap-2">
                      <span className="type-display-m tabular text-text-hi">{totalTimeParts(win.now.cardioSec).value}</span>
                      <span className="type-label text-text-mid">{totalTimeParts(win.now.cardioSec).unit === 'H' ? 'HOURS' : 'MIN'}</span>
                    </p>
                    <p className="type-body-s text-text-low">4 weeks before: {formatTotalTime(win.before.cardioSec, true)}</p>
                    {cardioRows.length > 0 ? (
                      <ul className="mt-1 flex flex-col gap-1">
                        {cardioRows.slice(0, 4).map((r) => (
                          <li key={r.key} className="flex items-baseline justify-between gap-3">
                            <span className="type-body-m min-w-0 truncate text-text-hi">{r.name}</span>
                            <span className="type-label tabular shrink-0 text-text-mid">
                              {r.sessions}× · {r.distanceM ? `${formatDistance(r.distanceM, r.metric, 'total')} · ` : ''}
                              {formatTotalTime(r.durationSec, true)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {cardioRows.length > 4 ? <p className="type-body-s text-text-low">+ {cardioRows.length - 4} more</p> : null}
                  </div>
                </Card>
              </div>
            ) : null}

            {/* C · MUSCLE GROUPS */}
            <div data-block data-stat-area="c" style={hideStyle}>
              <Card>
                <div className="flex flex-col gap-3">
                  <span className="type-label text-text-mid">MUSCLE GROUPS</span>
                  <span className="type-body-s text-text-low">Sets per week. Each exercise counts for its main muscle group.</span>
                  <SegmentedControl label="Muscle group view" value={view} options={VIEWS} onChange={setView} />
                  <HBarList rows={muscleBars} max={muscle.max} reveal={reveal} />
                  {muscle.untrained.length > 0 ? <p className="type-body-s text-text-low">Not trained in 12 weeks: {muscle.untrained.join(', ')}.</p> : null}
                </div>
              </Card>
            </div>

            {/* D · RECENT RECORDS */}
            <div data-block data-stat-area="d" style={hideStyle}>
              <Card>
                <div className="flex flex-col gap-2">
                  <span className="type-label text-text-mid">RECENT RECORDS</span>
                  {records.length === 0 ? (
                    <p className="type-body-s text-text-mid">No records yet. Your first session of an exercise sets the baseline – beat it next time.</p>
                  ) : (
                    <ul>
                      {records.map((r) => (
                        <li key={`${r.exerciseId}|${r.workoutId}`}>
                          <button
                            type="button"
                            onClick={() => openSheet('exercise', r.exerciseId)}
                            className="pressable row-hover flex min-h-14 w-full items-center justify-between gap-3 rounded-m text-left"
                          >
                            <span className="flex min-w-0 flex-col">
                              <span className="type-title-s truncate text-text-hi">{cachedExerciseName(r.exerciseId) ?? 'Exercise'}</span>
                              <span className="type-body-s text-text-low">
                                {recordHeadline({ type: r.type as PrType, value: r.value, reps: r.reps }, byIdKind(r.exerciseId)?.kind, byIdKind(r.exerciseId)?.cardioMetric)} · {dayMonth(r.date)}
                              </span>
                            </span>
                            {r.isNew ? (
                              <span className="type-label-s shrink-0 rounded-xs bg-accent px-2 py-0.5 text-accent-ink">NEW</span>
                            ) : (
                              <span className="type-label-s shrink-0 rounded-xs border border-text-hi px-1 text-text-hi">PR</span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </div>
          </>
        ) : null}

        {/* E · BODY WEIGHT (only with an entry, shown even before the first workout) */}
        {weight && (ready || stats.status !== 'loading') ? (
          <div data-block data-stat-area="e" style={hideStyle}>
            <Card pressable onClick={() => openSheet('body-weight')} aria-label={`Body weight ${formatKg(weight.kg)} kilograms. Open`}>
              <div className="flex flex-col gap-1">
                <span className="type-label text-text-mid">BODY WEIGHT</span>
                <span className="type-display-s tabular text-text-hi">{formatKg(weight.kg)} KG</span>
                <span className="type-body-s text-text-low">
                  since {dayMonth(weight.measuredOn)}
                  {ago && ago.measuredOn !== weight.measuredOn ? ` · 3 months: ${signed(weight.kg - ago.kg)}` : ''}
                </span>
                <Sparkline log={log} today={today} />
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </section>
  )
}

const signed = (diff: number): string => {
  const rounded = Math.round(diff * 10) / 10
  return rounded === 0 ? '±0 kg' : `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(1)} kg`
}

function Tile({ label, now, before, unit, reveal }: { label: string; now: number; before: number; unit?: string; reveal: boolean }) {
  if (now === 0 && before === 0) return null
  const fmt = (n: number) => (unit === 'KG' ? formatVolume(n) : String(Math.round(n)))
  return (
    <div className="min-w-0">
      <p className="type-title-m tabular text-text-hi">
        {reveal || statsRevealed() ? <RollingNumber value={Math.round(now)} format={(n) => (unit === 'KG' ? formatVolume(n) : String(n))} /> : fmt(now)}
        {unit ? <span className="type-label text-text-mid"> {unit}</span> : null}
      </p>
      <p className="type-label-s text-text-mid">{label}</p>
      <p className="type-body-s text-text-low">4 weeks before: {fmt(before)}</p>
    </div>
  )
}

/** 80 x 24 step line of the last stretch of the log; the final stretch to today is dashed. */
function Sparkline({ log, today }: { log: readonly { measuredOn: string; kg: number }[]; today: string }) {
  const from = addDays(today, -90)
  const points = log.filter((e) => e.measuredOn >= from)
  const start = entryAt(log, from)
  const series = [...(start && !points.some((p) => p.measuredOn === from) ? [{ measuredOn: from, kg: start.kg }] : []), ...points]
  if (series.length < 2) return null
  const kgs = series.map((s) => s.kg)
  const lo = Math.min(...kgs)
  const span = Math.max(Math.max(...kgs) - lo, 1)
  const t0 = Date.parse(from)
  const t1 = Date.parse(today)
  const x = (d: string) => ((Date.parse(d) - t0) / Math.max(t1 - t0, 1)) * 80
  const y = (kg: number) => 22 - ((kg - lo) / span) * 20
  let solid = ''
  series.forEach((p, i) => {
    solid += i === 0 ? `M${x(p.measuredOn)} ${y(p.kg)}` : ` H${x(p.measuredOn)} V${y(p.kg)}`
  })
  const lastEntry = series[series.length - 1]
  return (
    <svg width={80} height={24} viewBox="0 0 80 24" aria-hidden="true" className="mt-1">
      <path d={solid} fill="none" stroke="var(--primary-60)" strokeWidth={1.5} />
      <path d={`M${x(lastEntry.measuredOn)} ${y(lastEntry.kg)} H80`} fill="none" stroke="var(--primary-60)" strokeWidth={1.5} strokeDasharray="3 3" />
    </svg>
  )
}
