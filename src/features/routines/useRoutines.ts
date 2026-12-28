import { useCallback, useEffect } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import type { Json } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'
import { useOutbox, readOutbox } from '../workouts/outbox'
import { nextRoutine, splitOf, type Routine } from './next'
import type { RoutinePayload } from './templates'

interface RoutinesCache {
  at: number
  routines: Routine[]
  /** Split routine of the newest saved workout that had one. */
  lastSplitRoutineId: string | null
}

export const routinesStore = createCacheStore<RoutinesCache>(CACHE_KEYS.routines)

export type RoutineResult = 'ok' | 'offline' | 'duplicate' | 'limit' | 'gone' | 'failed'

/** Reads routines and the last split workout into the cache. False when a request failed. */
export async function loadRoutines(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('routines').select('id, name, rotation_position, routine_exercises(position, exercise_id, target_sets)').order('name')
  if (error) return false
  // The embedded select is typed loosely by hand-written types: describe the shape here
  type Row = { id: string; name: string; rotation_position: number | null; routine_exercises: { position: number; exercise_id: string; target_sets: number }[] | null }
  const routines: Routine[] = (data as unknown as Row[]).map((r) => ({
    id: r.id,
    name: r.name,
    rotation: r.rotation_position,
    exercises: [...(r.routine_exercises ?? [])].sort((a, b) => a.position - b.position).map((e) => ({ exerciseId: e.exercise_id, targetSets: e.target_sets })),
  }))
  const splitIds = routines.filter((r) => r.rotation !== null).map((r) => r.id)
  let lastSplitRoutineId: string | null = null
  if (splitIds.length > 0) {
    const last = await supabase
      .from('workouts')
      .select('routine_id')
      .in('routine_id', splitIds)
      .order('workout_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (last.error) return false
    lastSplitRoutineId = last.data?.routine_id ?? null
  }
  routinesStore.set(userId, { at: Date.now(), routines, lastSplitRoutineId })
  return true
}

const codeOf = (message: string): RoutineResult => {
  if (message.includes('too_many_routines')) return 'limit'
  if (message.includes('routine_not_found')) return 'gone'
  if (message.includes('routines_name_per_user') || message.includes('duplicate key')) return 'duplicate'
  return 'failed'
}

/** Creates or updates routines (ids present = update). Needs a connection. */
export async function saveRoutines(userId: string, routines: RoutinePayload[], replaceSplit = false): Promise<{ result: RoutineResult; ids: string[] }> {
  if (!supabase || !navigator.onLine) return { result: 'offline', ids: [] }
  const { data, error } = await supabase.rpc('save_routines', { p_routines: routines as unknown as Json, p_replace_split: replaceSplit })
  if (error) return { result: codeOf(error.message), ids: [] }
  await loadRoutines(userId)
  return { result: 'ok', ids: data }
}

/** The split is exactly these routines in this order. */
export async function setSplitOrder(userId: string, ids: string[]): Promise<RoutineResult> {
  if (!supabase || !navigator.onLine) return 'offline'
  const { error } = await supabase.rpc('set_split_order', { p_routine_ids: ids })
  if (error) return 'failed'
  await loadRoutines(userId)
  return 'ok'
}

/**
 * Optimistic split order: the new positions show at once, the server confirms. On any other
 * result the snapshot comes back (`beforeRestore` runs first, so the UI can record the rows for a glide back).
 */
export async function reorderSplit(userId: string, ids: string[], beforeRestore?: () => void): Promise<RoutineResult> {
  const snapshot = routinesStore.get(userId)
  if (snapshot) {
    const position = new Map(ids.map((id, i) => [id, i]))
    routinesStore.set(userId, { ...snapshot, routines: snapshot.routines.map((r) => (position.has(r.id) ? { ...r, rotation: position.get(r.id) ?? r.rotation } : r)) })
  }
  const result = await setSplitOrder(userId, ids)
  if (result !== 'ok' && snapshot) {
    beforeRestore?.()
    routinesStore.set(userId, snapshot)
  }
  return result
}

export async function deleteRoutine(userId: string, id: string): Promise<RoutineResult> {
  if (!supabase || !navigator.onLine) return 'offline'
  // 0 rows = already gone = success
  const { error } = await supabase.from('routines').delete().eq('id', id).select('id')
  if (error) return 'failed'
  await loadRoutines(userId)
  return 'ok'
}

/** Deletes several routines at once (replacing a split). Same results as deleteRoutine. */
export async function deleteRoutines(userId: string, ids: string[]): Promise<RoutineResult> {
  if (ids.length === 0) return 'ok'
  if (!supabase || !navigator.onLine) return 'offline'
  const { error } = await supabase.from('routines').delete().in('id', ids).select('id')
  if (error) return 'failed'
  await loadRoutines(userId)
  return 'ok'
}

/** Newest of the server's last split workout and queued workouts with a split routine (spec 07 §9.4). */
export function lastDoneRoutineId(userId: string, cache: RoutinesCache | null, queued = readOutbox()): string | null {
  const split = new Set(splitOf(cache?.routines ?? []).map((r) => r.id))
  const pending = queued
    .filter((i) => i.userId === userId && i.payload.routine_id && split.has(i.payload.routine_id))
    .sort((a, b) => b.payload.workout_date.localeCompare(a.payload.workout_date))[0]
  return pending?.payload.routine_id ?? cache?.lastSplitRoutineId ?? null
}

/** Routines from the cache at once; refreshed on mount unless `refresh` is false. */
export function useRoutines(userId: string, options: { refresh?: boolean } = {}) {
  const cache = useCacheValue(routinesStore, userId)
  const outbox = useOutbox()
  const refresh = useCallback(() => loadRoutines(userId), [userId])
  const shouldRefresh = options.refresh !== false
  useEffect(() => {
    if (shouldRefresh) void refresh()
  }, [refresh, shouldRefresh])
  const routines = cache?.routines ?? []
  const lastDone = lastDoneRoutineId(userId, cache, outbox)
  return {
    routines,
    known: cache !== null,
    lastDone,
    next: nextRoutine(splitOf(routines), lastDone),
    refresh,
  }
}
