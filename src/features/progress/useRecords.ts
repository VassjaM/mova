import { useCallback, useEffect, useState } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { EMPTY_BESTS, mergeBests, type Bests } from './records'
import type { CardioMetric, SetValues } from '../exercises/types'

interface RecordsCache {
  at: number
  byExercise: Record<string, Bests>
}

export const recordsStore = createCacheStore<RecordsCache>(CACHE_KEYS.records)

const num = (value: number | null): number | null => (value === null ? null : Number(value))

/** Reads all-time bests of every exercise into the cache. Returns false when the request failed. */
export async function loadRecords(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('exercise_records')
  if (error) return false
  const byExercise: Record<string, Bests> = {}
  for (const row of data) {
    byExercise[row.exercise_id] = {
      sessionCount: row.session_count,
      lastDate: row.last_date,
      weightKg: num(row.best_weight_kg),
      weightReps: row.best_weight_reps,
      e1rmKg: num(row.best_e1rm_kg),
      reps: row.max_reps,
      addedKg: num(row.max_added_kg),
      addedReps: row.max_added_reps,
      durationSec: row.max_duration_sec,
      distanceM: row.max_distance_m,
      bestSecPerKm: num(row.best_sec_per_km),
    }
  }
  recordsStore.set(userId, { at: Date.now(), byExercise })
  return true
}

let refreshedThisSession = false

/** After a logout or an ended session: the next sheet that opens reads the records again. */
export function resetRecordsSession(): void {
  refreshedThisSession = false
}

/** Refreshes once per app session when online (Start sheet, summary); never blocks. */
export function refreshRecordsOnce(userId: string): void {
  if (refreshedThisSession || !navigator.onLine) return
  refreshedThisSession = true
  void loadRecords(userId)
}

/** True when the cache exists but predates this app session (the summary then refreshes it, spec 07 §4.6). */
export const recordsAreStale = (userId: string): boolean => !refreshedThisSession && recordsStore.get(userId) !== null

/** After SAVE: folds a workout into the cached bests so the next workout compares against it (spec 07 §9.2). */
export function applyWorkoutToRecords(userId: string, exercises: { exerciseId: string; sets: SetValues[]; cardioMetric?: CardioMetric | null }[], date: string): void {
  const cache = recordsStore.get(userId)
  if (!cache) return
  const byExercise = { ...cache.byExercise }
  for (const e of exercises) byExercise[e.exerciseId] = mergeBests(byExercise[e.exerciseId] ?? EMPTY_BESTS, e.sets, date, e.cardioMetric)
  recordsStore.set(userId, { at: cache.at, byExercise })
}

/** Bests of every exercise: the cache at once, refreshed on mount. */
export function useRecords(userId: string) {
  const cache = useCacheValue(recordsStore, userId)
  const refresh = useCallback(() => loadRecords(userId), [userId])
  // A failed first read (no cache yet) lets screens stop showing placeholders
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    void refresh().then((ok) => setFailed(!ok))
  }, [refresh])
  return { byExercise: cache?.byExercise ?? null, refresh, failed }
}
