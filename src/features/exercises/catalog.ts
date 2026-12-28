/**
 * Exercise catalog, last values and the "repeat last" source (spec 06 §9.1, §10.5).
 * Every read has a synchronous cache twin, so the start sheet and a restored workout never wait.
 */
import { CACHE_KEYS, createCacheStore } from '../../lib/cacheStore'
import { readUserCache, writeJson } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { manageErrorOf, type ExerciseUpdate, type ManageError } from './exerciseFormLogic'
import { toKind } from './kind'
import { withArchived, withReplaced, withoutExercise } from './yours'
import type { CardioMetric, CatalogExercise, ExerciseKind, IndoorOption, LastSets, MuscleGroup, SetValues } from './types'

export const CATALOG_KEY = 'mova.exercises'
export const LAST_SETS_KEY = 'mova.lastSets'
export const LAST_WORKOUT_KEY = 'mova.lastWorkout'
export const REST_SEC_KEY = 'mova.restSec'

export interface CatalogCache {
  userId: string
  at: number
  rows: CatalogExercise[]
  groups: MuscleGroup[]
}
export interface LastSetsCache {
  userId: string
  at: number
  byExercise: Record<string, LastSets>
}
export interface LastWorkoutCache {
  userId: string
  workoutId: string
  title: string | null
  workoutDate: string
  /** In workout order, with the number of sets done. */
  exercises: { exerciseId: string; sets: number }[]
}

const EXERCISE_COLUMNS = 'id, user_id, name, kind, muscle_group, allows_added_weight, slug, cardio_metric, indoor_option'

type ExerciseRow = {
  id: string
  user_id: string | null
  name: string
  kind: string
  muscle_group: string | null
  allows_added_weight: boolean
  slug?: string | null
  cardio_metric?: string | null
  indoor_option?: string | null
}

const CARDIO_METRICS: readonly string[] = ['km_pace', 'km_speed', 'm_pace100', 'm_pace500', 'time']
const INDOOR_OPTIONS: readonly string[] = ['treadmill', 'indoor_bike', 'pool']

export const toCatalogExercise = (row: ExerciseRow): CatalogExercise => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  kind: toKind(row.kind),
  muscleGroup: row.muscle_group,
  allowsAddedWeight: row.allows_added_weight,
  slug: row.slug ?? null,
  cardioMetric: row.cardio_metric && CARDIO_METRICS.includes(row.cardio_metric) ? (row.cardio_metric as CardioMetric) : null,
  indoorOption: row.indoor_option && INDOOR_OPTIONS.includes(row.indoor_option) ? (row.indoor_option as IndoorOption) : null,
})

// ---------- catalog ----------

export const readCatalogCache = (userId: string): CatalogCache | null => readUserCache<CatalogCache>(CATALOG_KEY, userId)

const catalogListeners = new Set<() => void>()

/** Screens that show the catalog (Me) re-read it after a local change: create, rename, archive, delete. */
export function subscribeCatalog(listener: () => void): () => void {
  catalogListeners.add(listener)
  return () => {
    catalogListeners.delete(listener)
  }
}

/** Writes a locally changed catalog and tells the screens that show it. */
export function writeCatalogCache(cache: CatalogCache): void {
  writeJson(CATALOG_KEY, cache)
  catalogListeners.forEach((l) => l())
}

export async function fetchCatalog(userId: string): Promise<CatalogCache | null> {
  if (!supabase) return null
  const [exercises, groups] = await Promise.all([
    supabase.from('exercises').select(EXERCISE_COLUMNS).is('archived_at', null).order('name'),
    supabase.from('muscle_groups').select('key, label, sort_order').order('sort_order'),
  ])
  if (exercises.error || groups.error) return null
  const cache: CatalogCache = {
    userId,
    at: Date.now(),
    rows: exercises.data.map(toCatalogExercise),
    groups: groups.data.map((g) => ({ key: g.key, label: g.label, sortOrder: g.sort_order })),
  }
  writeJson(CATALOG_KEY, cache)
  return cache
}

export async function createExercise(
  userId: string,
  input: { name: string; kind: ExerciseKind; muscleGroup: string | null; allowsAddedWeight: boolean; cardioMetric?: CardioMetric | null },
): Promise<{ exercise: CatalogExercise } | { error: 'duplicate' | 'failed' }> {
  if (!supabase) return { error: 'failed' }
  const { data, error } = await supabase
    .from('exercises')
    .insert({
      name: input.name,
      kind: input.kind,
      muscle_group: input.muscleGroup,
      allows_added_weight: input.kind === 'bodyweight' && input.allowsAddedWeight,
      // cardio: the database requires the metric and the muscle group 'cardio' (spec 12 §9.2)
      ...(input.kind === 'cardio' ? { cardio_metric: input.cardioMetric ?? 'time', muscle_group: 'cardio' } : {}),
    })
    .select(EXERCISE_COLUMNS)
    .single()
  if (error) return { error: error.code === '23505' ? 'duplicate' : 'failed' }
  const exercise = toCatalogExercise(data)
  const cache = readCatalogCache(userId)
  if (cache) writeCatalogCache({ ...cache, rows: [...cache.rows, exercise] })
  return { exercise }
}

// ---------- last values ----------

export const readLastSetsCache = (userId: string): LastSetsCache | null => readUserCache<LastSetsCache>(LAST_SETS_KEY, userId)

type LastSetRow = {
  exercise_id: string
  set_number: number
  reps: number | null
  weight_kg: number | null
  added_weight_kg: number | null
  duration_sec: number | null
  workout_date: string
  distance_m?: number | null
  indoor?: boolean | null
}

export const toSetValues = (row: {
  reps: number | null
  weight_kg: number | null
  added_weight_kg: number | null
  duration_sec: number | null
  distance_m?: number | null
  indoor?: boolean | null
}): SetValues => ({
  reps: row.reps,
  weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
  addedWeightKg: row.added_weight_kg === null ? null : Number(row.added_weight_kg),
  durationSec: row.duration_sec,
  distanceM: row.distance_m ?? null,
  indoor: row.indoor ?? null,
})

function groupLastSets(rows: LastSetRow[]): Record<string, LastSets> {
  const byExercise: Record<string, LastSets> = {}
  for (const row of rows) {
    const entry = (byExercise[row.exercise_id] ??= { sets: [], date: row.workout_date })
    entry.sets[row.set_number - 1] = toSetValues(row)
  }
  return byExercise
}

/** All exercises (no ids) or only the given ones, merged into the cache. */
export async function fetchLastSets(userId: string, exerciseIds?: string[]): Promise<LastSetsCache | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('last_sets', exerciseIds ? { p_exercise_ids: exerciseIds } : {})
  if (error) return null
  const fresh = groupLastSets(data)
  const previous = readLastSetsCache(userId)
  const cache: LastSetsCache = {
    userId,
    at: Date.now(),
    byExercise: exerciseIds ? { ...previous?.byExercise, ...fresh } : fresh,
  }
  writeJson(LAST_SETS_KEY, cache)
  return cache
}

// ---------- repeat last ----------

export const readLastWorkout = (userId: string): LastWorkoutCache | null => readUserCache<LastWorkoutCache>(LAST_WORKOUT_KEY, userId)

export async function fetchLastWorkout(userId: string): Promise<LastWorkoutCache | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('workouts')
    .select('id, workout_date, title, workout_sets(position, set_number, exercise_id)')
    .order('workout_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return null
  if (!data) return null
  const sets = (data.workout_sets as unknown as { position: number; exercise_id: string }[]) ?? []
  const byPosition = new Map<number, { exerciseId: string; sets: number }>()
  for (const s of sets) {
    const entry = byPosition.get(s.position) ?? { exerciseId: s.exercise_id, sets: 0 }
    entry.sets += 1
    byPosition.set(s.position, entry)
  }
  const cache: LastWorkoutCache = {
    userId,
    workoutId: data.id,
    title: data.title,
    workoutDate: data.workout_date,
    exercises: [...byPosition.entries()].sort((a, b) => a[0] - b[0]).map(([, entry]) => entry),
  }
  writeJson(LAST_WORKOUT_KEY, cache)
  return cache
}

// ---------- rest time per exercise (times on only) ----------

interface RestCache {
  userId: string
  byExercise: Record<string, number>
}

export function readRestSec(userId: string, exerciseId: string, fallback: number): number {
  return readUserCache<RestCache>(REST_SEC_KEY, userId)?.byExercise[exerciseId] ?? fallback
}

export function writeRestSec(userId: string, exerciseId: string, sec: number): void {
  const cache = readUserCache<RestCache>(REST_SEC_KEY, userId) ?? { userId, byExercise: {} }
  writeJson(REST_SEC_KEY, { ...cache, byExercise: { ...cache.byExercise, [exerciseId]: sec } })
}

// ---------- manage own exercises (spec 07 §4.4.4) ----------

/** Name of an exercise for a sheet title, from the cached catalog (null = unknown yet). */
export function cachedExerciseName(id: string): string | null {
  try {
    const cache = JSON.parse(localStorage.getItem(CATALOG_KEY) ?? 'null') as CatalogCache | null
    return cache?.rows.find((r) => r.id === id)?.name ?? null
  } catch {
    return null
  }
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

/** Own archived exercises, cached so the YOURS lines never flash "Made by you" before "n archived" (spec 18 §11). */
export const archivedStore = createCacheStore<{ rows: CatalogExercise[] }>(CACHE_KEYS.archivedExercises)

/** Own archived exercises; the answer also fills `archivedStore`. Globals are never archived. */
export async function fetchArchivedExercises(userId: string): Promise<CatalogExercise[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('exercises').select(EXERCISE_COLUMNS).not('archived_at', 'is', null).order('name')
  if (error) return null
  const rows = data.map(toCatalogExercise)
  archivedStore.set(userId, { rows })
  return rows
}

let archivedReadFor: string | null = null

/** Me reads the archived list once per app session and member (like the records); never blocks. */
export function refreshArchivedOnce(userId: string): void {
  if (archivedReadFor === userId || !navigator.onLine) return
  archivedReadFor = userId
  void fetchArchivedExercises(userId)
}

/** Edits the cached archived list after a local change; without a cache there is nothing to keep in step. */
export function editArchivedCache(userId: string, edit: (rows: CatalogExercise[]) => CatalogExercise[]): void {
  const cache = archivedStore.get(userId)
  if (cache) archivedStore.set(userId, { rows: edit(cache.rows) })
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
