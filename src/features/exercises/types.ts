export type ExerciseKind = 'weighted' | 'bodyweight' | 'timed' | 'cardio'

/** Which distance an activity logs and how its intensity reads (spec 12 §3). */
export type CardioMetric = 'km_pace' | 'km_speed' | 'm_pace100' | 'm_pace500' | 'time'

/** Which OUTDOOR / TREADMILL style switch an activity offers (spec 12 §3). */
export type IndoorOption = 'treadmill' | 'indoor_bike' | 'pool'

export interface CatalogExercise {
  id: string
  /** Null = global exercise, otherwise the owner's custom exercise. */
  userId: string | null
  name: string
  kind: ExerciseKind
  /** Muscle group key; null = "Other" (custom exercises only). */
  muscleGroup: string | null
  allowsAddedWeight: boolean
  /** Stable name of a global exercise (templates map to it); missing in older caches. */
  slug?: string | null
  /** Cardio only; missing in caches from before cardio (treated as 'time'). */
  cardioMetric?: CardioMetric | null
  /** Cardio only: the switch the activity offers, if any. */
  indoorOption?: IndoorOption | null
}

export interface MuscleGroup {
  key: string
  label: string
  sortOrder: number
}

/** Inputs of one set; which fields are used depends on the exercise kind (spec 06 §4.4.2). */
export interface SetValues {
  reps: number | null
  weightKg: number | null
  /** Bodyweight exercises with allowsAddedWeight only; 0 is stored as null. */
  addedWeightKg: number | null
  /** Holds, and the time of a cardio entry. */
  durationSec: number | null
  /** Cardio entries only: integer metres for every activity (spec 12 §9.1). Missing = null. */
  distanceM?: number | null
  /** Cardio entries with an indoor switch: true = treadmill / indoor bike / pool. Missing = null. */
  indoor?: boolean | null
}

/** Last time's sets per exercise, for suggestions and "vs last time". */
export interface LastSets {
  sets: SetValues[]
  /** 'YYYY-MM-DD' of that workout. */
  date: string | null
}
