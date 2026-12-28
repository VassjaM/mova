/**
 * Pure helpers of the YOURS box and view in the Exercises sheet (spec 18 §6.2). No React, no
 * storage, no network (unit-tested).
 */
import type { CatalogExercise } from './types.ts'

const byName = (a: CatalogExercise, b: CatalogExercise) => a.name.localeCompare(b.name)

/** Own exercises A-Z: a list you made yourself does not reshuffle (spec 18 D2). */
export const ownRows = (rows: readonly CatalogExercise[]): CatalogExercise[] => rows.filter((e) => e.userId !== null).sort(byName)

/** Second line of the YOURS box (spec 18 §6.2.1). */
export function yoursLine(activeCount: number, archivedCount: number): string {
  if (archivedCount > 0) return `${archivedCount} archived`
  return activeCount > 0 ? 'Made by you' : 'Create your own'
}

/**
 * Appends a row unless its id is already there: `createExercise` writes the catalog cache first, and the
 * subscription in `useCatalog` has then already put the new row into the hook's state (spec 18 review M1).
 */
export const withAppended = (list: readonly CatalogExercise[], exercise: CatalogExercise): CatalogExercise[] => (list.some((e) => e.id === exercise.id) ? [...list] : [...list, exercise])

/** Local edits of the archived list (cache `mova.archivedExercises`, spec 18 §11), kept A-Z. */
export const withArchived = (list: readonly CatalogExercise[], exercise: CatalogExercise): CatalogExercise[] => [...list.filter((e) => e.id !== exercise.id), exercise].sort(byName)
export const withoutExercise = (list: readonly CatalogExercise[], id: string): CatalogExercise[] => list.filter((e) => e.id !== id)
/** Same list with one exercise replaced (a rename); a list without it stays as it is. */
export const withReplaced = (list: readonly CatalogExercise[], exercise: CatalogExercise): CatalogExercise[] => list.map((e) => (e.id === exercise.id ? exercise : e)).sort(byName)
