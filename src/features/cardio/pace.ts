/**
 * Pace and speed of a cardio entry (spec 12 §4.2). Derived at read time, never stored.
 * One formula in one place; SQL mirrors it only for the best pace (exercise_progress).
 */
import type { CardioMetric } from '../exercises/types.ts'

/** Shortest distance that may set a best pace, matching the SQL (a sprint or typo must not win). */
export const PACE_MIN_DISTANCE_M: Record<Exclude<CardioMetric, 'time'>, number> = {
  km_pace: 1000,
  km_speed: 1000,
  m_pace100: 100,
  m_pace500: 500,
}

/** Metrics that log a distance. */
export const hasDistance = (metric: CardioMetric): boolean => metric !== 'time'

/** Seconds per kilometre. */
export const secPerKm = (durationSec: number, distanceM: number): number => (durationSec / distanceM) * 1000

/** Speed in km/h. */
export const speedKmh = (durationSec: number, distanceM: number): number => (distanceM / durationSec) * 3.6

/** How the intensity of a metric reads: seconds per 1 km / 100 m / 500 m, or a speed. */
export type PaceKind = 'per_km' | 'per_100m' | 'per_500m' | 'speed'

export function paceFor(metric: CardioMetric): PaceKind | null {
  if (metric === 'km_pace') return 'per_km'
  if (metric === 'km_speed') return 'speed'
  if (metric === 'm_pace100') return 'per_100m'
  if (metric === 'm_pace500') return 'per_500m'
  return null
}

/** Seconds per pace unit (km, 100 m or 500 m) for the pace metrics, null otherwise. */
export function paceSeconds(metric: CardioMetric, durationSec: number, distanceM: number): number | null {
  if (distanceM <= 0 || durationSec <= 0) return null
  if (metric === 'km_pace') return (durationSec / distanceM) * 1000
  if (metric === 'm_pace100') return (durationSec / distanceM) * 100
  if (metric === 'm_pace500') return (durationSec / distanceM) * 500
  return null
}

/** Typo guard (spec 12 §6.2.4): highest believable speed in km/h per global activity; own activities have none. */
const PLAUSIBLE_KMH: Record<string, number> = {
  walking: 12,
  hiking: 12,
  running: 30,
  cycling: 80,
  swimming: 8,
  'rowing-machine': 25,
}

export const plausibilityLimit = (slug: string | null | undefined): number | null => (slug ? (PLAUSIBLE_KMH[slug] ?? null) : null)

/** True when the entry is faster than the activity's limit (a hint, never a block). */
export function isImplausiblyFast(slug: string | null | undefined, durationSec: number, distanceM: number): boolean {
  const limit = plausibilityLimit(slug)
  return limit !== null && durationSec > 0 && distanceM > 0 && speedKmh(durationSec, distanceM) > limit
}
