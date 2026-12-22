/** Validating parser for the `crew_member` JSON (spec 08 §7.5). Pure: anything unexpected becomes null. */
import type { Json } from '../../lib/database.types'
import type { CardioMetric } from '../exercises/types'

export type CrewPrType = 'weight' | 'e1rm' | 'reps' | 'added' | 'distance' | 'duration'

/** One cardio activity, summed per day or per week; never per entry, never the indoor flag (spec 12 §10). */
export interface CrewCardio {
  /** Null for own activities: their names stay private. */
  exerciseName: string | null
  metric: CardioMetric
  /** Entries this week (top-level list); 1 in a day row, where the server sums per day. */
  entries: number
  distanceM: number | null
  durationSec: number
}

const METRICS: readonly string[] = ['km_pace', 'km_speed', 'm_pace100', 'm_pace500', 'time']

export interface CrewDay {
  date: string
  workouts: number
  sets: number
  liftedKg: number
  /** Muscle group keys, most sets first. */
  muscleGroups: string[]
  cardio: CrewCardio[]
}

export interface CrewRecord {
  /** Cardio records only: how the distance is shown (km or m); null for strength. */
  metric: CardioMetric | null
  /** Null for custom exercises: their names stay private. */
  exerciseName: string | null
  /** Exercise kind, so a 'duration' record reads 'Longest hold' or 'Longest time' (spec 12 F1). */
  kind: string | null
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
      cardio: CrewCardio[]
      records: CrewRecord[]
    }

const PR_TYPES: readonly string[] = ['weight', 'e1rm', 'reps', 'added', 'distance', 'duration']

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

function parseCardio(raw: unknown): CrewCardio | null {
  if (!isObject(raw)) return null
  const durationSec = num(raw.duration_sec)
  if (durationSec === null) return null
  const metric = str(raw.metric)
  return {
    exerciseName: str(raw.exercise_name),
    metric: metric !== null && METRICS.includes(metric) ? (metric as CardioMetric) : 'time',
    entries: num(raw.entries) ?? 1,
    distanceM: num(raw.distance_m),
    durationSec,
  }
}

const parseCardioList = (v: unknown): CrewCardio[] => (Array.isArray(v) ? v.map(parseCardio).filter((c): c is CrewCardio => c !== null) : [])

function parseDay(raw: unknown): CrewDay | null {
  if (!isObject(raw)) return null
  const date = str(raw.date)
  const workouts = num(raw.workouts)
  const sets = num(raw.sets)
  const liftedKg = num(raw.lifted_kg)
  if (date === null || workouts === null || sets === null || liftedKg === null) return null
  const groups = Array.isArray(raw.muscle_groups) ? raw.muscle_groups.filter((g): g is string => typeof g === 'string') : []
  return { date, workouts, sets, liftedKg, muscleGroups: groups, cardio: parseCardioList(raw.cardio) }
}

function parseRecord(raw: unknown): CrewRecord | null {
  if (!isObject(raw)) return null
  const date = str(raw.date)
  const prType = str(raw.pr_type)
  const value = num(raw.value)
  if (date === null || prType === null || value === null || !PR_TYPES.includes(prType)) return null
  const metric = str(raw.metric)
  return { exerciseName: str(raw.exercise_name), kind: str(raw.kind), metric: metric !== null && METRICS.includes(metric) ? (metric as CardioMetric) : null, date, prType: prType as CrewPrType, value, reps: num(raw.reps), previous: num(raw.previous) }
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
    cardio: parseCardioList(json.cardio),
    records: list(json.records).map(parseRecord).filter((r): r is CrewRecord => r !== null),
  }
}
