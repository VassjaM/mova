/**
 * The stat registry (spec 09 §5.4): every stat path, its type and its format, in one table.
 * The validator, the template filler and parseStats all read it, so a key lives in exactly one place.
 * Adding a stat = SQL + this table + fixtures.
 */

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
  crew: { members: number; workouts: number; liftedKg: number } | null
}

const MAX_LIST = 5

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** True when `value` fits a scalar format (null is handled by the caller). */
function fitsFormat(format: StatFormat, value: unknown): boolean {
  switch (format) {
    case 'int':
    case 'duration':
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
 * Checks every key of a server response (or a fixture) against the registry and returns it typed,
 * or null when anything is off. Unknown keys are ignored, so a newer server never breaks an older app.
 */
export function parseStats(json: unknown): WrappedStats | null {
  if (!isRecord(json)) return null
  for (const [path, def] of Object.entries(STAT_REGISTRY)) {
    if (def.virtual) continue
    const parts = path.split('.')
    // A leaf below an object is only checked when the object itself is present
    if (parts.length === 2) {
      const parent = json[parts[0]]
      if (parent === null || parent === undefined) continue
      if (!isRecord(parent)) return null
      if (!checkValue(def, parent[parts[1]])) return null
      continue
    }
    if (!checkValue(def, json[path])) return null
  }
  return json as unknown as WrappedStats
}
