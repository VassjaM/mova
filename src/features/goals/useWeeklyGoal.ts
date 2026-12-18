import { useCallback, useEffect } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { goalFor, type CelebratedFlag, type GoalRow } from './goal'

interface GoalCache {
  at: number
  rows: GoalRow[]
}

export const goalStore = createCacheStore<GoalCache>(CACHE_KEYS.weeklyGoal)
/** The week and goal value last celebrated on this device (spec 07 §9.6). Only G3 writes it; shouldResetCelebration clears it. */
export const celebratedStore = createCacheStore<CelebratedFlag>(CACHE_KEYS.goalCelebrated)

export type SaveGoalResult = 'ok' | 'offline' | 'clock' | 'failed'

/** Reads the goal history into the cache. Returns false when the request failed. */
export async function loadGoals(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('weekly_goals').select('week_start, target').order('week_start')
  if (error) return false
  goalStore.set(userId, { at: Date.now(), rows: data.map((r) => ({ weekStart: r.week_start, target: r.target })) })
  return true
}

/** Sets (or, with null, removes) the goal from the current week on (spec 07 §9.1). */
export async function saveGoal(userId: string, target: number | null, weekStart: string): Promise<SaveGoalResult> {
  if (!supabase || !navigator.onLine) return 'offline'
  const { error } = await supabase.rpc('set_weekly_goal', { p_target: target, p_week_start: weekStart })
  if (error) return error.message.includes('invalid_week') ? 'clock' : 'failed'
  // Reload the history: the server decides whether this week keeps a row (net changes only)
  await loadGoals(userId)
  return 'ok'
}

/** Goal history of the user, shown from the cache at once and refreshed when the screen mounts. */
export function useWeeklyGoal(userId: string) {
  const cache = useCacheValue(goalStore, userId)
  const refresh = useCallback(() => loadGoals(userId), [userId])
  useEffect(() => {
    void refresh()
  }, [refresh])
  const rows = cache?.rows ?? []
  return {
    rows,
    /** False until the first successful load (cache or network). */
    known: cache !== null,
    goalOf: (weekStart: string) => goalFor(rows, weekStart),
    refresh,
  }
}
