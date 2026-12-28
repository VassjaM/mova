/**
 * Error mapping and update shape of managing own exercises (spec 18 §9.4). Kept apart from the form
 * logic so the catalog (in the /today entry) does not pull the form texts and options with it.
 */
import type { CardioMetric, ExerciseKind } from './types'

export type ManageError = 'duplicate' | 'type_locked' | 'in_use' | 'failed'

/** Maps a PostgREST error to what the member sees (spec 18 §9.4). Network errors have no code. */
export function manageErrorOf(error: { code?: string | null; message?: string | null }): ManageError {
  if (error.code === '23505') return 'duplicate'
  const message = error.message ?? ''
  if (message.includes('exercise_type_locked')) return 'type_locked'
  if (message.includes('exercise_in_use')) return 'in_use'
  return 'failed'
}

/** Columns for one update; type columns are only present when they changed (the 1.6.0 database refuses them). */
export interface ExerciseUpdate {
  name: string
  muscleGroup: string | null
  kind?: ExerciseKind
  allowsAddedWeight?: boolean
  cardioMetric?: CardioMetric | null
}
