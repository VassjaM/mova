/**
 * The stat registry (spec 09 §5.4): every stat path, its type and its format, in one table.
 * The validator, the template filler and parseStats all read it, so a key lives in exactly one place.
 * Adding a stat = SQL + this table + fixtures.
 */

import type { CardioMetric } from '../../exercises/types.ts'

export type StatFormat =
  | 'int'
  | 'kg'
  | 'date'
  | 'month'
  | 'weekday'
  | 'duration'
  | 'text'
  | 'bool'
  | 'object'
  | 'list'
  | 'series'
  /** Seconds of cardio, printed like the app's total time ("45", "96:40"). */
  | 'totaltime'
  /** Metres, printed as km or m after the activity's metric (`<object>.metric`). */
  | 'distanceTotal'
  | 'distanceEntry'
  | 'metric'

export interface StatDef {
  format: StatFormat
  /** The value (or the whole object) may be null. */
  nullable?: boolean
  /** list: the keys of one item and their formats. */
  items?: Record<string, StatFormat>
  /** series: the fixed number of entries. */
  size?: number
  /** A derived path (`list.length`): not part of the server JSON. */
  virtual?: boolean
  /** Added after 2026 (spec 21 §7.1): may be absent, and a malformed value counts as absent. */
  optional?: boolean
}

export const STAT_REGISTRY: Record<string, StatDef> = {
  year: { format: 'int' },
  firstYear: { format: 'bool' },
  totalWorkouts: { format: 'int' },
  trainingDays: { format: 'int' },
  activeWeeks: { format: 'int' },
  activeMonths: { format: 'int' },
  longestWeekStreak: { format: 'int' },
  goalWeeksMet: { format: 'int' },
  totalSets: { format: 'int' },
  totalReps: { format: 'int' },
  totalLiftedKg: { format: 'int' },
  totalHoldSec: { format: 'duration' },
  exerciseCount: { format: 'int' },
  favoriteExercise: { format: 'object', nullable: true },
  'favoriteExercise.name': { format: 'text', nullable: true },
  'favoriteExercise.sessions': { format: 'int', nullable: true },
  topExercises: { format: 'list', items: { name: 'text', sessions: 'int' } },
  'topExercises.length': { format: 'int', virtual: true },
  topMuscleGroups: { format: 'list', items: { label: 'text', sets: 'int' } },
  'topMuscleGroups.length': { format: 'int', virtual: true },
  monthlyWorkouts: { format: 'series', size: 12 },
  strongestMonth: { format: 'object', nullable: true },
  'strongestMonth.month': { format: 'month', nullable: true },
  'strongestMonth.workouts': { format: 'int', nullable: true },
  weekdayWorkouts: { format: 'series', size: 7 },
  favoriteWeekday: { format: 'object', nullable: true },
  'favoriteWeekday.isodow': { format: 'weekday', nullable: true },
  'favoriteWeekday.workouts': { format: 'int', nullable: true },
  heaviestLift: { format: 'object', nullable: true },
  'heaviestLift.exerciseName': { format: 'text', nullable: true },
  'heaviestLift.weightKg': { format: 'kg', nullable: true },
  'heaviestLift.reps': { format: 'int', nullable: true },
  'heaviestLift.date': { format: 'date', nullable: true },
  recordsCount: { format: 'int' },
  firstWorkout: { format: 'object', nullable: true },
  'firstWorkout.date': { format: 'date', nullable: true },
  'firstWorkout.exerciseName': { format: 'text', nullable: true },
  crew: { format: 'object', nullable: true },
  'crew.members': { format: 'int', nullable: true },
  'crew.workouts': { format: 'int', nullable: true },
  'crew.liftedKg': { format: 'int', nullable: true },
  'crew.cardioHours': { format: 'int', optional: true },
  totalCardioSec: { format: 'totaltime', optional: true },
  cardioSessions: { format: 'int', optional: true },
  monthlyCardioMin: { format: 'series', size: 12, optional: true },
  strongestCardioMonth: { format: 'object', nullable: true, optional: true },
  'strongestCardioMonth.month': { format: 'month', optional: true },
  'strongestCardioMonth.minutes': { format: 'int', optional: true },
  cardioActivities: { format: 'list', items: { name: 'text', sessions: 'int', durationSec: 'int' }, optional: true },
  'cardioActivities.length': { format: 'int', virtual: true },
  topCardioDistance: { format: 'object', nullable: true, optional: true },
  'topCardioDistance.name': { format: 'text', optional: true },
  'topCardioDistance.metric': { format: 'metric', optional: true },
  'topCardioDistance.sessions': { format: 'int', optional: true },
  'topCardioDistance.distanceM': { format: 'distanceTotal', optional: true },
  longestCardio: { format: 'object', nullable: true, optional: true },
  'longestCardio.name': { format: 'text', optional: true },
  'longestCardio.metric': { format: 'metric', optional: true },
  'longestCardio.distanceM': { format: 'distanceEntry', optional: true },
  'longestCardio.date': { format: 'date', optional: true },
  favoriteStrength: { format: 'object', nullable: true, optional: true },
  'favoriteStrength.name': { format: 'text', optional: true },
  'favoriteStrength.sessions': { format: 'int', optional: true },
  topStrength: { format: 'list', items: { name: 'text', sessions: 'int' }, optional: true },
  'topStrength.length': { format: 'int', virtual: true },
}

export interface WrappedStats {
  year: number
  firstYear: boolean
  totalWorkouts: number
  trainingDays: number
  activeWeeks: number
  activeMonths: number
  longestWeekStreak: number
  goalWeeksMet: number
  totalSets: number
  totalReps: number
  totalLiftedKg: number
  totalHoldSec: number
  exerciseCount: number
  favoriteExercise: { name: string; sessions: number } | null
  topExercises: { name: string; sessions: number }[]
  topMuscleGroups: { label: string; sets: number }[]
  monthlyWorkouts: number[]
  strongestMonth: { month: number; workouts: number } | null
  weekdayWorkouts: number[]
  favoriteWeekday: { isodow: number; workouts: number } | null
  heaviestLift: { exerciseName: string; weightKg: number; reps: number; date: string } | null
  recordsCount: number
  firstWorkout: { date: string; exerciseName: string } | null
  crew: { members: number; workouts: number; liftedKg: number; cardioHours?: number } | null
  // Spec 21: missing before the 1300 migration and in older device caches
  totalCardioSec?: number
  cardioSessions?: number
  monthlyCardioMin?: number[]
  strongestCardioMonth?: { month: number; minutes: number } | null
  cardioActivities?: { name: string; sessions: number; durationSec: number }[]
  topCardioDistance?: { name: string; metric: CardioMetric; sessions: number; distanceM: number } | null
  longestCardio?: { name: string; metric: CardioMetric; distanceM: number; date: string } | null
  favoriteStrength?: { name: string; sessions: number } | null
  topStrength?: { name: string; sessions: number }[]
}

const MAX_LIST = 5
const DISTANCE_METRICS: readonly unknown[] = ['km_pace', 'km_speed', 'm_pace100', 'm_pace500']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** True when `value` fits a scalar format (null is handled by the caller). */
function fitsFormat(format: StatFormat, value: unknown): boolean {
  switch (format) {
    case 'int':
    case 'duration':
    case 'totaltime':
    case 'distanceTotal':
    case 'distanceEntry':
      return typeof value === 'number' && Number.isInteger(value) && value >= 0
    case 'kg':
      return typeof value === 'number' && Number.isFinite(value) && value >= 0
    case 'month':
      return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12
    case 'weekday':
      return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7
    case 'date':
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    case 'text':
      return typeof value === 'string' && value.length > 0
    case 'bool':
      return typeof value === 'boolean'
    case 'metric':
      return DISTANCE_METRICS.includes(value)
    default:
      return false
  }
}

/** Reads a dotted path; arrays answer `.length`. Missing and null both give null. */
export function getStat(stats: unknown, path: string): unknown {
  let current: unknown = stats
  for (const part of path.split('.')) {
    if (current === null || current === undefined) return null
    if (Array.isArray(current) && part === 'length') {
      current = current.length
    } else if (isRecord(current)) {
      current = current[part]
    } else {
      return null
    }
  }
  return current ?? null
}

function checkValue(def: StatDef, value: unknown): boolean {
  if (value === null || value === undefined) return def.nullable === true
  switch (def.format) {
    case 'object':
      return isRecord(value)
    case 'list': {
      if (!Array.isArray(value) || value.length > MAX_LIST) return false
      return value.every(
        (item) => isRecord(item) && Object.entries(def.items ?? {}).every(([key, format]) => fitsFormat(format, item[key])),
      )
    }
    case 'series':
      return Array.isArray(value) && value.length === def.size && value.every((n) => fitsFormat('int', n))
    default:
      return fitsFormat(def.format, value)
  }
}

/**
 * A copy without the malformed newer stats, so each of them simply counts as missing (spec 21 §7.1).
 * A bad leaf drops its whole (newer) object; in the older `crew` object only the leaf goes.
 */
export function withoutBadOptional<T extends object>(stats: T): T {
  const clean: Record<string, unknown> = { ...(stats as Record<string, unknown>) }
  for (const [path, def] of Object.entries(STAT_REGISTRY)) {
    if (!def.optional) continue
    const [top, leaf] = path.split('.')
    const value = clean[top]
    if (value === undefined) continue
    if (leaf === undefined) {
      if (!checkValue(def, value)) delete clean[top]
      continue
    }
    if (!isRecord(value) || checkValue(def, value[leaf])) continue
    if (STAT_REGISTRY[top].optional) delete clean[top]
    else clean[top] = Object.fromEntries(Object.entries(value).filter(([key]) => key !== leaf))
  }
  return clean as T
}

/**
 * Checks every key of a server response (or a fixture) against the registry and returns it typed,
 * or null when anything is off. Unknown keys are ignored, so a newer server never breaks an older app.
 * Newer (optional) keys never fail the whole answer.
 */
export function parseStats(json: unknown): WrappedStats | null {
  if (!isRecord(json)) return null
  const clean = withoutBadOptional(json)
  for (const [path, def] of Object.entries(STAT_REGISTRY)) {
    if (def.virtual || def.optional) continue
    const parts = path.split('.')
    // A leaf below an object is only checked when the object itself is present
    if (parts.length === 2) {
      const parent = clean[parts[0]]
      if (parent === null || parent === undefined) continue
      if (!isRecord(parent)) return null
      if (!checkValue(def, parent[parts[1]])) return null
      continue
    }
    if (!checkValue(def, clean[path])) return null
  }
  return clean as unknown as WrappedStats
}
