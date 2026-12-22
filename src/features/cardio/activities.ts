/**
 * LOG CARDIO activity selection (spec 13 §6.6): categories by slug and the quick activities.
 * Pure functions, no React, no storage (unit-tested).
 */
import { mostUsed, recentFallback, type BestsById } from '../exercises/browse.ts'
import type { CatalogExercise, LastSets } from '../exercises/types.ts'

/** Spec 13 D5. Client-side only: 10 activities do not justify a database column. */
export const CARDIO_CATEGORIES = [
  { key: 'foot', label: 'ON FOOT', slugs: ['running', 'walking', 'hiking'] },
  { key: 'bike-swim', label: 'BIKE & SWIM', slugs: ['cycling', 'swimming'] },
  { key: 'machines', label: 'MACHINES', slugs: ['rowing-machine', 'elliptical', 'stair-stepper'] },
  { key: 'workouts', label: 'WORKOUTS', slugs: ['jump-rope', 'hiit'] },
] as const

/** Catalog order of the global activities (the order of the seed). */
const CATALOG_SLUGS: readonly string[] = CARDIO_CATEGORIES.flatMap((c) => c.slugs)

export const QUICK_ACTIVITIES = 4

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

export interface ActivityGroup {
  key: string
  label: string
  items: CatalogExercise[]
}

/** Groups for the activities view: the four categories, MORE (unmapped globals), YOURS. Empty groups are dropped. */
export function groupActivities(cardio: readonly CatalogExercise[]): ActivityGroup[] {
  const ordered = catalogOrder(cardio)
  const known = new Set<string>(CATALOG_SLUGS)
  const groups: ActivityGroup[] = [
    ...CARDIO_CATEGORIES.map((c) => ({
      key: c.key as string,
      label: c.label as string,
      items: ordered.filter((e) => e.userId === null && c.slugs.some((s) => s === e.slug)),
    })),
    { key: 'more', label: 'MORE', items: ordered.filter((e) => e.userId === null && !known.has(e.slug ?? '')) },
    { key: 'yours', label: 'YOURS', items: ordered.filter((e) => e.userId !== null) },
  ]
  return groups.filter((g) => g.items.length > 0)
}

/**
 * Up to four chips: favourites A-Z, then most used (last 91 days), then catalog order. The
 * preselected activity is always included: it takes the last slot when it did not make the list.
 */
export function quickActivities(
  cardio: readonly CatalogExercise[],
  favourites: ReadonlySet<string>,
  bests: BestsById | null,
  lastSets: Readonly<Record<string, LastSets | undefined>>,
  preselectedId: string | null,
  today: string,
  limit = QUICK_ACTIVITIES,
): CatalogExercise[] {
  const favs = cardio.filter((e) => favourites.has(e.id)).sort(byName)
  const taken = new Set(favs.map((e) => e.id))
  const used = bests ? mostUsed(cardio, bests, today, taken, Infinity) : recentFallback(cardio, lastSets, taken, Infinity)
  used.forEach((e) => taken.add(e.id))
  const fill = catalogOrder(cardio).filter((e) => !taken.has(e.id))
  const list = [...favs, ...used, ...fill].slice(0, limit)
  const pre = cardio.find((e) => e.id === preselectedId)
  if (pre && !list.some((e) => e.id === pre.id)) {
    if (list.length >= limit) list[limit - 1] = pre
    else list.push(pre)
  }
  return list
}
