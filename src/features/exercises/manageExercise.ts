/**
 * Deleting an own exercise (spec 18 §9.3, §9.4). Lives next to the catalog, not in it, because the clean-up
 * touches the routines and favourites caches (routines import the outbox, which imports the catalog).
 */
import { writeJson } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { loadRoutines, routinesStore } from '../routines/useRoutines'
import { CATALOG_KEY, editArchivedCache, readCatalogCache } from './catalog'
import { manageErrorOf, type ManageError } from './exerciseFormLogic'
import { forgetFavourite } from './favourites'
import { forgetExerciseInMemories } from './pickerMemory'
import { withoutExercise } from './yours'

/** Calls `delete_own_exercise` (never queued: a queued delete could hit an exercise that gets logged meanwhile). */
export async function deleteOwnExercise(userId: string, id: string): Promise<{ ok: true } | { error: ManageError }> {
  if (!supabase) return { error: 'failed' }
  const { error } = await supabase.rpc('delete_own_exercise', { p_exercise_id: id })
  if (error) return { error: manageErrorOf(error) }

  const catalog = readCatalogCache(userId)
  if (catalog) writeJson(CATALOG_KEY, { ...catalog, rows: catalog.rows.filter((r) => r.id !== id) })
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
