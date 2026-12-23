/**
 * Chart data of an exercise (spec 07 §9.3, §4.4.2). Pure functions: rows from `exercise_progress`
 * in, points and scales out.
 */
import type { Database } from '../../lib/database.types'
import { addDays } from '../workouts/week.ts'
import type { CardioMetric, ExerciseKind } from '../exercises/types'

export type ProgressRow = Database['public']['Functions']['exercise_progress']['Returns'][number]

export type Metric = 'strength' | 'heaviest' | 'volume' | 'reps' | 'extra' | 'time' | 'distance' | 'pace' | 'speed'
export type Range = '3M' | '1Y' | 'ALL'

export interface ChartPoint {
  /** Workout date, 'YYYY-MM-DD'. */
  x: string
  y: number
  /** Workout id. */
  id: string
}

export const METRIC_LABEL: Record<Metric, string> = {
  strength: 'STRENGTH',
  heaviest: 'HEAVIEST',
  volume: 'VOLUME',
  reps: 'REPS',
  extra: 'EXTRA KG',
  time: 'TIME',
  distance: 'DISTANCE',
  pace: 'PACE',
  speed: 'SPEED',
}

/** Metrics of a kind, default first (spec 07 Q7). EXTRA KG only when some session had extra weight. */
export function metricsFor(kind: ExerciseKind, hasExtraWeight: boolean, cardioMetric?: CardioMetric | null): Metric[] {
  if (kind === 'timed') return ['time']
  if (kind === 'cardio') {
    if (!cardioMetric || cardioMetric === 'time') return ['time']
    return cardioMetric === 'km_speed' ? ['distance', 'time', 'speed'] : ['distance', 'time', 'pace']
  }
  if (kind === 'weighted') return ['strength', 'heaviest', 'volume']
  return hasExtraWeight ? ['reps', 'extra', 'volume'] : ['reps', 'volume']
}

/** Pace metrics invert the y axis: faster (a smaller number) is higher. */
export const isInverted = (metric: Metric): boolean => metric === 'pace'

/** Best pace of a session from seconds per km: per km, per 100 m or per 500 m (speed in km/h). */
export function paceValue(secPerKm: number, metric: Metric, cardioMetric: CardioMetric | null | undefined): number {
  if (metric === 'speed') return 3600 / secPerKm
  if (cardioMetric === 'm_pace100') return secPerKm / 10
  if (cardioMetric === 'm_pace500') return secPerKm / 2
  return secPerKm
}

const valueOf = (row: ProgressRow, metric: Metric, cardioMetric?: CardioMetric | null): number | null => {
  const n = (v: number | null) => (v === null ? null : Number(v))
  switch (metric) {
    case 'distance':
      return n(row.max_distance_m)
    case 'pace':
    case 'speed': {
      const sec = n(row.best_sec_per_km)
      return sec === null || sec <= 0 ? null : paceValue(sec, metric, cardioMetric)
    }
    case 'strength':
      return n(row.best_e1rm_kg)
    case 'heaviest':
      return n(row.top_weight_kg)
    case 'volume':
      return Number(row.volume_kg)
    case 'reps':
      return n(row.max_reps)
    case 'extra': {
      const added = n(row.max_added_kg)
      return added !== null && added > 0 ? added : null
    }
    case 'time':
      return n(row.max_duration_sec)
  }
}

/** All sessions that have a value for the metric (e.g. STRENGTH skips sessions with only > 12 reps). Oldest first. */
export function pointsFor(rows: readonly ProgressRow[], metric: Metric, cardioMetric?: CardioMetric | null): ChartPoint[] {
  const points: ChartPoint[] = []
  for (const row of rows) {
    const y = valueOf(row, metric, cardioMetric)
    if (y !== null) points.push({ x: row.workout_date, y, id: row.workout_id })
  }
  return points
}

/** First day of a range (3M = today - 91 days, 1Y = today - 365 days); ALL starts at the first session. */
export function rangeStart(range: Range, today: string, firstDate: string): string {
  if (range === '3M') return addDays(today, -91)
  if (range === '1Y') return addDays(today, -365)
  return firstDate
}

export const inRange = (points: readonly ChartPoint[], range: Range, today: string): ChartPoint[] =>
  range === 'ALL' ? [...points] : points.filter((p) => p.x >= rangeStart(range, today, p.x))

/**
 * The record point: the first session that reached the all-time best of the metric (ties: the
 * earliest). None for VOLUME (not a record, Q5), none without points and none when the best is the
 * baseline session (the first row). A single point that is not the first row is a record (R07-N3).
 */
export function recordPointId(points: readonly ChartPoint[], metric: Metric, firstSessionId: string | undefined): string | null {
  // volume is not a record (Q5); best pace / speed is shown but never gold (spec 12 Q7)
  if (metric === 'volume' || metric === 'pace' || metric === 'speed' || points.length === 0) return null
  let best = points[0]
  for (const p of points) if (p.y > best.y) best = p
  // The baseline is the first session (row), not the first point: sessions without an e1RM have no point (R07-N3)
  return best.id === firstSessionId ? null : best.id
}

/** The metric of every row's record flags is not needed here: PR tags use the row flags directly. */
export const isPrRow = (row: ProgressRow): boolean => row.pr_weight || row.pr_e1rm || row.pr_reps || row.pr_added || row.pr_duration || row.pr_distance

/** "Nice" tick values (1, 2, 2.5, 5 x 10^n steps) covering [min, max] with about `count` lines. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const rough = span / Math.max(count - 1, 1)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude
  const ticks: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) ticks.push(Number(v.toFixed(6)))
  return ticks
}

export interface YDomain {
  min: number
  max: number
}

/**
 * y range of the visible points padded by 10 %; all values equal gets +-5 % (never a zero-height
 * scale); `minSpan` keeps tiny changes tiny (body weight: 4 kg).
 */
export function yDomain(values: readonly number[], minSpan = 0): YDomain {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (hi === lo) {
    const pad = Math.max(Math.abs(hi) * 0.05, minSpan / 2, 0.5)
    return { min: lo - pad, max: hi + pad }
  }
  const pad = (hi - lo) * 0.1
  let min = lo - pad
  let max = hi + pad
  if (max - min < minSpan) {
    const mid = (max + min) / 2
    min = mid - minSpan / 2
    max = mid + minSpan / 2
  }
  return { min, max }
}

/** Index of the point whose x is nearest to a target x (binary search, spec 07 §13 long history). */
export function nearestIndex(xs: readonly number[], target: number): number {
  let lo = 0
  let hi = xs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (xs[mid] < target) lo = mid
    else hi = mid
  }
  return Math.abs(xs[lo] - target) <= Math.abs((xs[hi] ?? Infinity) - target) ? lo : hi
}
