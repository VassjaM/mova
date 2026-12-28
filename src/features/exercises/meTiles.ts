/**
 * Pure helpers of the EXERCISES block on Me (spec 18 §6.1): which exercises are LATEST and what the
 * tiles say. No React, no storage, no network (unit-tested).
 */
import type { CatalogExercise } from './types.ts'

interface Trained {
  sessionCount: number
  lastDate: string | null
}

/** Trained exercises, newest session first (spec 07 §4.3), then A-Z. Without records nothing counts as trained. */
export function trainedRows(rows: readonly CatalogExercise[], byExercise: Readonly<Record<string, Trained>> | null): CatalogExercise[] {
  if (!byExercise) return []
  return rows
    .filter((e) => (byExercise[e.id]?.sessionCount ?? 0) > 0)
    .sort((a, b) => (byExercise[b.id].lastDate ?? '').localeCompare(byExercise[a.id].lastDate ?? '') || a.name.localeCompare(b.name))
}

/** Favourites tile line: the first two A-Z, "+n" for the rest; the tile truncates what does not fit. */
export function favouritesLine(favourites: readonly CatalogExercise[]): string {
  if (favourites.length === 0) return 'Star the ones you use most'
  const shown = favourites.slice(0, 2).map((e) => e.name).join(' · ')
  return favourites.length > 2 ? `${shown} +${favourites.length - 2}` : shown
}

export const favouritesLabel = (favourites: readonly CatalogExercise[]): string =>
  favourites.length === 0 ? 'Favourites, 0' : `Favourites, ${favourites.length}: ${favourites.slice(0, 2).map((e) => e.name).join(', ')}`

/** Starts with the visible word YOURS so Voice Control users can say what they see (WCAG 2.5.3, spec 18 §6.1). */
export const yoursLabel = (count: number, archived: number): string =>
  `Yours, ${count} ${count === 1 ? 'exercise' : 'exercises'}${archived > 0 ? `, ${archived} archived` : ''}`

export const allLine = (trained: number): string => (trained > 0 ? `${trained} trained · by muscle group` : 'Browse by muscle group')

export const allLabel = (total: number, trained: number): string => `All exercises, ${total}${trained > 0 ? `, ${trained} trained` : ''}`
