/**
 * Managing own exercises (spec 18 §9.3, §9.4): update, archive, read one, delete. Lives next to the catalog, not in it:
 * only lazy sheets use it, and the delete clean-up touches the routines and favourites caches (routines import the
 * outbox, which imports the catalog).
 */
import { supabase } from '../../lib/supabase'
import { loadRoutines, routinesStore } from '../routines/useRoutines'
import { EXERCISE_COLUMNS, editArchivedCache, readCatalogCache, toCatalogExercise, writeCatalogCache } from './catalog'
import { manageErrorOf, type ExerciseUpdate, type ManageError } from './manageError'
import { forgetFavourite } from './favourites'
import { forgetExerciseInMemories } from './pickerMemory'
import type { CatalogExercise } from './types'
import { withArchived, withReplaced, withoutExercise } from './yours'

/** Calls `delete_own_exercise` (never queued: a queued delete could hit an exercise that gets logged meanwhile). */
export async function deleteOwnExercise(userId: string, id: string): Promise<{ ok: true } | { error: ManageError }> {
  if (!supabase) return { error: 'failed' }
  const { error } = await supabase.rpc('delete_own_exercise', { p_exercise_id: id })
  if (error) return { error: manageErrorOf(error) }

  const catalog = readCatalogCache(userId)
  if (catalog) writeCatalogCache({ ...catalog, rows: catalog.rows.filter((r) => r.id !== id) })
  editArchivedCache(userId, (rows) => withoutExercise(rows, id))
  forgetFavourite(userId, id)
  forgetExerciseInMemories(id)
  // The server removed it from every routine; mirror that at once and read the truth in the background
  const routines = routinesStore.get(userId)
  if (routines) {
    routinesStore.set(userId, { ...routines, routines: routines.routines.map((r) => ({ ...r, exercises: r.exercises.filter((e) => e.exerciseId !== id) })) })
    void loadRoutines(userId)
  }
  return { ok: true }
}

/** One exercise by id, archived ones included (RLS: global or own). */
export async function fetchExercise(id: string): Promise<{ exercise: CatalogExercise; archived: boolean } | null | 'error'> {
  if (!supabase) return 'error'
  const { data, error } = await supabase
    .from('exercises')
    .select('id, user_id, name, kind, muscle_group, allows_added_weight, slug, cardio_metric, indoor_option, archived_at')
    .eq('id', id)
    .maybeSingle()
  if (error) return 'error'
  return data ? { exercise: toCatalogExercise(data), archived: data.archived_at !== null } : null
}

export type ManageResult = { exercise: CatalogExercise } | { error: ManageError }

/** Updates an own exercise (spec 18 §9.4); keeps the cached catalog in step. Type columns are only sent when they changed. */
export async function updateExercise(userId: string, id: string, input: ExerciseUpdate): Promise<ManageResult> {
  if (!supabase) return { error: 'failed' }
  const columns = {
    name: input.name,
    muscle_group: input.muscleGroup,
    ...(input.kind !== undefined ? { kind: input.kind } : {}),
    ...(input.allowsAddedWeight !== undefined ? { allows_added_weight: input.allowsAddedWeight } : {}),
    ...(input.cardioMetric !== undefined ? { cardio_metric: input.cardioMetric } : {}),
  }
  const { data, error } = await supabase.from('exercises').update(columns).eq('id', id).select(EXERCISE_COLUMNS).single()
  if (error) return { error: manageErrorOf(error) }
  const exercise = toCatalogExercise(data)
  const cache = readCatalogCache(userId)
  if (cache) writeCatalogCache({ ...cache, rows: cache.rows.map((r) => (r.id === id ? exercise : r)) })
  editArchivedCache(userId, (rows) => withReplaced(rows, exercise))
  return { exercise }
}

/** Archive (leaves the picker) or unarchive (comes back); the history stays either way. */
export async function setExerciseArchived(userId: string, exercise: CatalogExercise, archived: boolean): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase
    .from('exercises')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', exercise.id)
  if (error) return false
  const cache = readCatalogCache(userId)
  if (cache) {
    const rows = archived ? cache.rows.filter((r) => r.id !== exercise.id) : [...cache.rows.filter((r) => r.id !== exercise.id), exercise]
    writeCatalogCache({ ...cache, rows })
  }
  editArchivedCache(userId, (rows) => (archived ? withArchived(rows, exercise) : withoutExercise(rows, exercise.id)))
  return true
}
