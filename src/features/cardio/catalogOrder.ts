/**
 * Catalog order of the cardio activities. Its own small module: the picker needs it for the CARDIO box,
 * and the rest of activities.ts belongs in the lazy LOG CARDIO chunk (spec 13 §14).
 */
import type { CatalogExercise } from '../exercises/types.ts'

/** Slugs of the global activities in the order of the seed (the same order as the categories of spec 13 D5). */
export const CATALOG_SLUGS: readonly string[] = [
  'running',
  'walking',
  'hiking',
  'cycling',
  'swimming',
  'rowing-machine',
  'elliptical',
  'stair-stepper',
  'jump-rope',
  'hiit',
]

const byName = (a: CatalogExercise, b: CatalogExercise) => a.name.localeCompare(b.name)
const slugIndex = (e: CatalogExercise) => {
  const i = CATALOG_SLUGS.indexOf(e.slug ?? '')
  return i === -1 ? CATALOG_SLUGS.length : i
}

/** Globals in catalog order (unknown new ones after, A-Z), then own activities A-Z. */
export function catalogOrder(cardio: readonly CatalogExercise[]): CatalogExercise[] {
  const globals = cardio.filter((e) => e.userId === null).sort((a, b) => slugIndex(a) - slugIndex(b) || byName(a, b))
  return [...globals, ...cardio.filter((e) => e.userId !== null).sort(byName)]
}
