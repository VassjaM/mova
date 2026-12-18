export type ExerciseKind = 'weighted' | 'bodyweight' | 'timed'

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
  durationSec: number | null
}

/** Last time's sets per exercise, for suggestions and "vs last time". */
export interface LastSets {
  sets: SetValues[]
  /** 'YYYY-MM-DD' of that workout. */
  date: string | null
}
