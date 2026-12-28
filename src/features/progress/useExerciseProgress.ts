import { useCallback, useEffect, useState } from 'react'
import { CACHE_KEYS, createCacheStore } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { toSetValues } from '../exercises/catalog'
import type { SetValues } from '../exercises/types'
import type { ProgressRow } from './chartData'

const KEEP = 5

interface ProgressCache {
  /** Most recently opened first. */
  order: string[]
  byExercise: Record<string, ProgressRow[]>
}

export const progressStore = createCacheStore<ProgressCache>(CACHE_KEYS.progress)

/** In memory for the app session; the last 5 opened exercises are also kept in storage (offline). */
// Keyed by user too: global exercises share ids across accounts
const memory = new Map<string, ProgressRow[]>()
const memoryKey = (userId: string, exerciseId: string): string => `${userId}|${exerciseId}`

/** Dropped on logout (clearWorkoutCaches). */
export const clearProgressMemory = (): void => memory.clear()

function remember(userId: string, exerciseId: string, rows: ProgressRow[]): void {
  memory.set(memoryKey(userId, exerciseId), rows)
  const cache = progressStore.get(userId)
  const order = [exerciseId, ...(cache?.order ?? []).filter((id) => id !== exerciseId)].slice(0, KEEP)
  const byExercise: Record<string, ProgressRow[]> = {}
  for (const id of order) byExercise[id] = id === exerciseId ? rows : (cache?.byExercise[id] ?? [])
  progressStore.set(userId, { order, byExercise })
}

export type ProgressStatus = 'loading' | 'ready' | 'error'

/** `exercise_progress` rows of one exercise (oldest first): cache at once, server value replaces it. */
export function useExerciseProgress(userId: string, exerciseId: string) {
  const cached = memory.get(memoryKey(userId, exerciseId)) ?? progressStore.get(userId)?.byExercise[exerciseId] ?? null
  const [rows, setRows] = useState<ProgressRow[] | null>(cached)
  const [status, setStatus] = useState<ProgressStatus>(cached ? 'ready' : 'loading')

  const load = useCallback(async () => {
    if (!supabase) return setStatus((s) => (s === 'loading' ? 'error' : s))
    const { data, error } = await supabase.rpc('exercise_progress', { p_exercise_id: exerciseId })
    if (error) return setStatus((s) => (s === 'loading' ? 'error' : s))
    setRows(data)
    setStatus('ready')
    remember(userId, exerciseId, data)
  }, [userId, exerciseId])

  useEffect(() => {
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  return {
    rows,
    status,
    retry: () => {
      setStatus('loading')
      void load()
    },
  }
}

/** Sets of this exercise in the given workouts (HISTORY list), keyed by workout id. */
export async function fetchSessionSets(exerciseId: string, workoutIds: string[]): Promise<Map<string, SetValues[]> | null> {
  if (!supabase || workoutIds.length === 0) return new Map()
  const { data, error } = await supabase
    .from('workout_sets')
    .select('workout_id, set_number, reps, weight_kg, added_weight_kg, duration_sec, distance_m, indoor')
    .eq('exercise_id', exerciseId)
    .in('workout_id', workoutIds)
    .order('set_number')
  if (error) return null
  const byWorkout = new Map<string, SetValues[]>()
  for (const row of data) byWorkout.set(row.workout_id, [...(byWorkout.get(row.workout_id) ?? []), toSetValues(row)])
  return byWorkout
}
