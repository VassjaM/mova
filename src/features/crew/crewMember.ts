/** Validating parser for the `crew_member` JSON (spec 08 §7.5). Pure: anything unexpected becomes null. */
import type { Json } from '../../lib/database.types'

export type CrewPrType = 'weight' | 'e1rm' | 'reps' | 'added' | 'duration'

export interface CrewDay {
  date: string
  workouts: number
  sets: number
  liftedKg: number
  /** Muscle group keys, most sets first. */
  muscleGroups: string[]
}

export interface CrewRecord {
  /** Null for custom exercises: their names stay private. */
  exerciseName: string | null
  date: string
  prType: CrewPrType
  value: number
  reps: number | null
  previous: number | null
}

export type CrewMemberDetail =
  | { locked: true }
  | { shares: false }
  | {
      shares: true
      days: CrewDay[]
      muscleSets: { muscleGroup: string | null; sets: number }[]
      records: CrewRecord[]
    }

const PR_TYPES: readonly string[] = ['weight', 'e1rm', 'reps', 'added', 'duration']

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

function parseDay(raw: unknown): CrewDay | null {
  if (!isObject(raw)) return null
  const date = str(raw.date)
  const workouts = num(raw.workouts)
  const sets = num(raw.sets)
  const liftedKg = num(raw.lifted_kg)
  if (date === null || workouts === null || sets === null || liftedKg === null) return null
  const groups = Array.isArray(raw.muscle_groups) ? raw.muscle_groups.filter((g): g is string => typeof g === 'string') : []
  return { date, workouts, sets, liftedKg, muscleGroups: groups }
}

function parseRecord(raw: unknown): CrewRecord | null {
  if (!isObject(raw)) return null
  const date = str(raw.date)
  const prType = str(raw.pr_type)
  const value = num(raw.value)
  if (date === null || prType === null || value === null || !PR_TYPES.includes(prType)) return null
  return { exerciseName: str(raw.exercise_name), date, prType: prType as CrewPrType, value, reps: num(raw.reps), previous: num(raw.previous) }
}

/** Null = the member does not exist (the RPC returned null) or the payload is not understood. */
export function parseCrewMember(json: Json | null): CrewMemberDetail | null {
  if (!isObject(json)) return null
  if (json.locked === true) return { locked: true }
  if (json.shares === false) return { shares: false }
  if (json.shares !== true) return null
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  return {
    shares: true,
    days: list(json.days).map(parseDay).filter((d): d is CrewDay => d !== null),
    muscleSets: list(json.muscle_sets).flatMap((raw) => {
      if (!isObject(raw)) return []
      const sets = num(raw.sets)
      return sets === null ? [] : [{ muscleGroup: str(raw.muscle_group), sets }]
    }),
    records: list(json.records).map(parseRecord).filter((r): r is CrewRecord => r !== null),
  }
}
