/**
 * Pure helpers of the exercise browser (spec 13 §11.1): group tiles, favourites, MOST USED, order
 * inside a group, the picks summary. No React, no storage, no network (unit-tested).
 */
import type { Bests } from '../progress/records.ts'
import type { CatalogExercise, LastSets, MuscleGroup } from './types.ts'

export const CARDIO_KEY = 'cardio'
export const OTHER_KEY = 'other'
/** MOST USED looks at the last 91 days, today included (spec 13 §6.1.3). */
export const MOST_USED_DAYS = 91
export const MOST_USED_LIMIT = 5
export const FAVOURITES_HOME_LIMIT = 5

export type BestsById = Readonly<Record<string, Bests | undefined>>

const byName = (a: CatalogExercise, b: CatalogExercise) => a.name.localeCompare(b.name)

/** Group key an exercise is listed under; custom exercises without a group (or an unknown one) are "other". */
export function groupKeyOf(exercise: CatalogExercise, groups: readonly MuscleGroup[]): string {
  return exercise.muscleGroup !== null && groups.some((g) => g.key === exercise.muscleGroup) ? exercise.muscleGroup : OTHER_KEY
}

export function rowsOfGroup(rows: readonly CatalogExercise[], groups: readonly MuscleGroup[], key: string): CatalogExercise[] {
  return rows.filter((e) => groupKeyOf(e, groups) === key)
}

export interface Tile {
  key: string
  label: string
  /** Exercises listed under the box (mode add: only those not yet in the workout). */
  count: number
  /** Exercises of the group with at least one session (Exercises sheet: "5 TRAINED"). */
  trained: number
  picked: number
  /** CARDIO: full width, with a preview line. */
  wide: boolean
  /** A lonely last strength box takes the whole row. */
  spanFull: boolean
}

interface TileOptions {
  pickedIds?: readonly string[]
  /** Exercises that are already in the workout / routine: not counted. */
  excludeIds?: readonly string[]
  bests?: BestsById | null
}

/** One box per group that has exercises: sort order, then OTHER, CARDIO last (spec 13 §6.1.4). */
export function groupTiles(rows: readonly CatalogExercise[], groups: readonly MuscleGroup[], options: TileOptions = {}): Tile[] {
  const picked = new Set(options.pickedIds ?? [])
  const excluded = new Set(options.excludeIds ?? [])
  const make = (key: string, label: string): Tile | null => {
    const inGroup = rowsOfGroup(rows, groups, key)
    if (inGroup.length === 0) return null
    return {
      key,
      label,
      count: inGroup.filter((e) => !excluded.has(e.id)).length,
      trained: inGroup.filter((e) => (options.bests?.[e.id]?.sessionCount ?? 0) > 0).length,
      picked: inGroup.filter((e) => picked.has(e.id)).length,
      wide: key === CARDIO_KEY,
      spanFull: false,
    }
  }
  const strength = [...groups]
    .filter((g) => g.key !== CARDIO_KEY)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => make(g.key, g.label))
  const cardioLabel = groups.find((g) => g.key === CARDIO_KEY)?.label ?? 'Cardio'
  const tiles = [...strength, make(OTHER_KEY, 'Other'), make(CARDIO_KEY, cardioLabel)].filter((t): t is Tile => t !== null)
  // 2-column logic: an odd number of strength boxes leaves the last one alone in its row
  const strengthTiles = tiles.filter((t) => !t.wide)
  if (strengthTiles.length % 2 === 1) strengthTiles[strengthTiles.length - 1].spanFull = true
  return tiles
}

/** Favourites among the rows, A-Z (never by usage, spec 13 D2). */
export function favouriteRows(rows: readonly CatalogExercise[], favourites: ReadonlySet<string>, limit = Infinity): CatalogExercise[] {
  return rows.filter((e) => favourites.has(e.id)).sort(byName).slice(0, limit)
}

/** Adds days to a 'YYYY-MM-DD' date (UTC arithmetic, so no daylight saving surprises). */
function shiftDay(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * Most done exercises of the last 91 days: sessions desc, then last date desc, then name.
 * Needs the records cache (`bests`); without it use `recentFallback`.
 */
export function mostUsed(
  rows: readonly CatalogExercise[],
  bests: BestsById | null,
  today: string,
  exclude: ReadonlySet<string> = new Set(),
  limit = MOST_USED_LIMIT,
): CatalogExercise[] {
  if (!bests) return []
  const since = shiftDay(today, -(MOST_USED_DAYS - 1))
  const stat = (e: CatalogExercise) => bests[e.id]
  return rows
    .filter((e) => {
      const b = stat(e)
      return !exclude.has(e.id) && b !== undefined && b.sessionCount > 0 && b.lastDate !== null && b.lastDate >= since
    })
    .sort((a, b) => stat(b)!.sessionCount - stat(a)!.sessionCount || stat(b)!.lastDate!.localeCompare(stat(a)!.lastDate!) || byName(a, b))
    .slice(0, limit)
}

/** Without a records cache: the newest exercises by their last sets (the old RECENT rule). */
export function recentFallback(
  rows: readonly CatalogExercise[],
  lastSets: Readonly<Record<string, LastSets | undefined>>,
  exclude: ReadonlySet<string> = new Set(),
  limit = MOST_USED_LIMIT,
): CatalogExercise[] {
  const dateOf = (e: CatalogExercise) => lastSets[e.id]?.date ?? ''
  return rows
    .filter((e) => !exclude.has(e.id) && dateOf(e) !== '')
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || byName(a, b))
    .slice(0, limit)
}

/**
 * Order inside a group (Q4): done exercises first, then the rest A-Z.
 * `picker`: most sessions first. `me`: newest session first (spec 07 rule).
 */
export function groupRows(
  rows: readonly CatalogExercise[],
  bests: BestsById | null,
  order: 'picker' | 'me',
): { done: CatalogExercise[]; notDone: CatalogExercise[] } {
  const count = (e: CatalogExercise) => bests?.[e.id]?.sessionCount ?? 0
  const date = (e: CatalogExercise) => bests?.[e.id]?.lastDate ?? ''
  const done = rows.filter((e) => count(e) > 0)
  done.sort(
    order === 'picker'
      ? (a, b) => count(b) - count(a) || date(b).localeCompare(date(a)) || byName(a, b)
      : (a, b) => date(b).localeCompare(date(a)) || byName(a, b),
  )
  return { done, notDone: rows.filter((e) => count(e) === 0).sort(byName) }
}

/** Longest list of picked names that fits one line, with "+n" for the rest (spec 13 §6.1.6). */
export function pickSummary(names: readonly string[], fits: (text: string) => boolean): string {
  const text = (shown: number) => {
    const rest = names.length - shown
    return [...names.slice(0, shown), ...(rest > 0 ? [`+${rest}`] : [])].join(' · ')
  }
  for (let shown = names.length; shown >= 1; shown--) {
    if (fits(text(shown))) return text(shown)
  }
  // Not even one name fits: show the first anyway, the line clips
  return names.length > 0 ? text(1) : ''
}
