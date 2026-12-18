import { formatClock, formatNumber } from '../../lib/format'
import type { ExerciseKind } from '../exercises/types'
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

export function buildTiles(rows: readonly ProgressRow[], kind: ExerciseKind): Tile[] {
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
  if (kind === 'timed') {
    const longest = best(rows, (r) => r.max_duration_sec)
    const tiles: Tile[] = longest
      ? [{ key: 'longest', label: 'LONGEST', value: formatClock(Number(longest.max_duration_sec)), sub: date(longest), spoken: `Longest hold, ${formatClock(Number(longest.max_duration_sec))}, ${date(longest)}` }]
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
export function RecordsTiles({ rows, kind }: { rows: readonly ProgressRow[]; kind: ExerciseKind }) {
  const tiles = buildTiles(rows, kind)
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
