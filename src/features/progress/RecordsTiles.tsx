import { formatNumber } from '../../lib/format'
import { describeTime, distanceParts, formatEntryTime } from '../cardio/format'
import type { CardioMetric, ExerciseKind } from '../exercises/types'
import { dayMonth } from '../workouts/week'
import type { ProgressRow } from './chartData'
import { displayE1rm } from './records'

interface Tile {
  key: string
  label: string
  value: string
  sub: string
  /** One text block for screen readers (spec 07 §12). */
  spoken: string
}

/** The first session with the best (max) value, so a tie credits the earliest. */
function best(rows: readonly ProgressRow[], pick: (row: ProgressRow) => number | null): ProgressRow | null {
  let top: ProgressRow | null = null
  let topValue = -Infinity
  for (const row of rows) {
    const value = pick(row)
    if (value !== null && Number(value) > topValue) {
      top = row
      topValue = Number(value)
    }
  }
  return top
}

/** Best pace tile: BEST PACE "4:58 /KM" (per 100 m / 500 m derived from seconds per km) or TOP SPEED "31.2 KM/H". */
function paceTile(row: ProgressRow, metric: CardioMetric, date: string): Tile {
  const sec = Number(row.best_sec_per_km)
  if (metric === 'km_speed') {
    const kmh = (3600 / sec).toFixed(1)
    return { key: 'pace', label: 'TOP SPEED', value: `${kmh} KM/H`, sub: date, spoken: `Top speed, ${kmh} kilometres per hour, ${date}` }
  }
  const per = metric === 'm_pace100' ? sec / 10 : metric === 'm_pace500' ? sec / 2 : sec
  const unit = metric === 'm_pace100' ? '/100 M' : metric === 'm_pace500' ? '/500 M' : '/KM'
  const text = formatEntryTime(Math.round(per))
  return { key: 'pace', label: 'BEST PACE', value: `${text} ${unit}`, sub: date, spoken: `Best pace, ${describeTime(Math.round(per))} per ${metric === 'km_pace' ? 'kilometre' : metric === 'm_pace100' ? '100 metres' : '500 metres'}, ${date}` }
}

export function buildTiles(rows: readonly ProgressRow[], kind: ExerciseKind, cardioMetric?: CardioMetric | null): Tile[] {
  const sessions: Tile = { key: 'sessions', label: 'SESSIONS', value: String(rows.length), sub: '', spoken: `Sessions, ${rows.length}` }
  const date = (row: ProgressRow) => dayMonth(row.workout_date)
  if (kind === 'weighted') {
    const heaviest = best(rows, (r) => r.top_weight_kg)
    const strength = best(rows, (r) => r.best_e1rm_kg)
    const tiles: Tile[] = []
    if (heaviest) {
      const kg = formatNumber(Number(heaviest.top_weight_kg))
      tiles.push({
        key: 'heaviest',
        label: 'HEAVIEST',
        value: `${kg} KG`,
        sub: `× ${heaviest.top_weight_reps} · ${date(heaviest)}`,
        spoken: `Heaviest, ${kg} kilograms, ${heaviest.top_weight_reps} reps, ${date(heaviest)}`,
      })
    }
    if (strength) {
      const kg = formatNumber(displayE1rm(Number(strength.best_e1rm_kg)))
      tiles.push({ key: 'strength', label: 'STRENGTH', value: `${kg} KG`, sub: `est. 1RM · ${date(strength)}`, spoken: `Strength, estimated one-rep max ${kg} kilograms, ${date(strength)}` })
    }
    return [...tiles, sessions]
  }
  if (kind === 'cardio') {
    const metric = cardioMetric ?? 'time'
    const tiles: Tile[] = []
    const far = metric === 'time' ? null : best(rows, (r) => r.max_distance_m)
    if (far) {
      const { value, unit } = distanceParts(Number(far.max_distance_m), metric)
      tiles.push({ key: 'distance', label: 'LONGEST', value: `${value} ${unit.toUpperCase()}`, sub: date(far), spoken: `Longest, ${value} ${unit === 'km' ? 'kilometres' : 'metres'}, ${date(far)}` })
    }
    const long = best(rows, (r) => r.max_duration_sec)
    if (long) tiles.push({ key: 'time', label: 'LONGEST TIME', value: formatEntryTime(Number(long.max_duration_sec)), sub: date(long), spoken: `Longest time, ${describeTime(Number(long.max_duration_sec))}, ${date(long)}` })
    // lowest seconds per km wins
    const fast = metric === 'time' ? null : best(rows, (r) => (r.best_sec_per_km === null ? null : -Number(r.best_sec_per_km)))
    if (fast) tiles.push(paceTile(fast, metric, date(fast)))
    return [...tiles, sessions]
  }
  if (kind === 'timed') {
    const longest = best(rows, (r) => r.max_duration_sec)
    const tiles: Tile[] = longest
      ? [{ key: 'longest', label: 'LONGEST', value: formatEntryTime(Number(longest.max_duration_sec)), sub: date(longest), spoken: `Longest hold, ${formatEntryTime(Number(longest.max_duration_sec))}, ${date(longest)}` }]
      : []
    return [...tiles, sessions]
  }
  const most = best(rows, (r) => r.max_reps)
  const extra = best(rows, (r) => (r.max_added_kg !== null && Number(r.max_added_kg) > 0 ? r.max_added_kg : null))
  const tiles: Tile[] = []
  if (most) tiles.push({ key: 'reps', label: 'MOST REPS', value: String(most.max_reps), sub: date(most), spoken: `Most reps, ${most.max_reps}, ${date(most)}` })
  if (extra) {
    const kg = formatNumber(Number(extra.max_added_kg))
    tiles.push({ key: 'extra', label: 'HEAVIEST EXTRA', value: `+${kg} KG`, sub: `× ${extra.max_added_reps} · ${date(extra)}`, spoken: `Heaviest extra weight, ${kg} kilograms, ${extra.max_added_reps} reps, ${date(extra)}` })
  }
  return [...tiles, sessions]
}

/** Records of an exercise as tiles (spec 07 §4.4.1). Chalk only, not animated (opened often). */
export function RecordsTiles({ rows, kind, cardioMetric }: { rows: readonly ProgressRow[]; kind: ExerciseKind; cardioMetric?: CardioMetric | null }) {
  const tiles = buildTiles(rows, kind, cardioMetric)
  return (
    <section aria-label="Records" className="flex flex-wrap gap-x-8 gap-y-4">
      {tiles.map((tile) => (
        <div key={tile.key} role="group" aria-label={tile.spoken}>
          <p className="type-display-s tabular text-text-hi" aria-hidden="true">
            {tile.value}
          </p>
          <p className="type-label text-text-mid" aria-hidden="true">
            {tile.label}
          </p>
          {tile.sub ? (
            <p className="type-body-s text-text-low" aria-hidden="true">
              {tile.sub}
            </p>
          ) : null}
        </div>
      ))}
    </section>
  )
}
