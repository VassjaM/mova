import { useCallback, useEffect, useState } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { onWorkoutSaved } from '../workouts/outbox'
import { addDays, weekStartOf } from '../workouts/week'
import type { DayRow, MuscleSetRow, RecordRow } from './stats'

interface StatsCache {
  at: number
  days: DayRow[]
  muscleSets: MuscleSetRow[]
  records: RecordRow[]
}

export const statsStore = createCacheStore<StatsCache>(CACHE_KEYS.stats)

/** Monday of the current week minus 77 days: 12 full weeks back (spec 07 §9.1). */
export const statsFrom = (today: string): string => addDays(weekStartOf(today), -77)

export async function loadStats(userId: string, today: string): Promise<boolean> {
  if (!supabase) return false
  const from = statsFrom(today)
  const [days, sets, records] = await Promise.all([
    supabase.rpc('training_days', { p_from: from }),
    supabase.rpc('muscle_group_sets', { p_from: from }),
    supabase.rpc('recent_records', { p_since: addDays(today, -90) }),
  ])
  if (days.error || sets.error || records.error) return false
  statsStore.set(userId, { at: Date.now(), days: days.data, muscleSets: sets.data, records: records.data })
  return true
}

/** Dashboard data: cache at once, refreshed on mount and after every saved workout. */
export function useStats(userId: string, today: string) {
  const cache = useCacheValue(statsStore, userId)
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(async () => setFailed(!(await loadStats(userId, today))), [userId, today])
  useEffect(() => {
    void refresh()
    return onWorkoutSaved(() => void refresh())
  }, [refresh])
  return {
    data: cache,
    status: cache ? ('ready' as const) : failed ? ('offline' as const) : ('loading' as const),
    retry: () => {
      setFailed(false)
      void refresh()
    },
  }
}
