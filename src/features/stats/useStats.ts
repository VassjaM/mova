import { useCallback, useEffect, useState } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { onWorkoutSaved } from '../workouts/outbox'
import { addDays, weekStartOf } from '../workouts/week'
import type { CardioWorkout, DayRow, MuscleSetRow, RecordRow } from './stats'

interface StatsCache {
  at: number
  days: DayRow[]
  muscleSets: MuscleSetRow[]
  records: RecordRow[]
  /** Cardio of the last 8 weeks per workout (F block); missing in caches from before cardio. */
  cardioWorkouts?: CardioWorkout[]
}

export const statsStore = createCacheStore<StatsCache>(CACHE_KEYS.stats)

/** Monday of the current week minus 77 days: 12 full weeks back (spec 07 §9.1). */
export const statsFrom = (today: string): string => addDays(weekStartOf(today), -77)

export async function loadStats(userId: string, today: string): Promise<boolean> {
  if (!supabase) return false
  const from = statsFrom(today)
  const [days, sets, records, summaries] = await Promise.all([
    supabase.rpc('training_days', { p_from: from }),
    supabase.rpc('muscle_group_sets', { p_from: from }),
    supabase.rpc('recent_records', { p_since: addDays(today, -90) }),
    supabase.rpc('workout_summaries_between', { p_from: addDays(today, -55), p_to: today }),
  ])
  if (days.error || sets.error || records.error) return false
  // The cardio rows are an extra: a failure there leaves the F block empty, not the whole dashboard
  const cardioWorkouts: CardioWorkout[] = summaries.error
    ? []
    : summaries.data.filter((w) => w.cardio && w.cardio.length > 0).map((w) => ({ date: w.workout_date, cardio: w.cardio ?? [] }))
  statsStore.set(userId, { at: Date.now(), days: days.data, muscleSets: sets.data, records: records.data, cardioWorkouts })
  return true
}

/** Dashboard data: cache at once, refreshed on mount and after every saved workout. */
export function useStats(userId: string, today: string) {
  const cache = useCacheValue(statsStore, userId)
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(async () => setFailed(!(await loadStats(userId, today))), [userId, today])
  useEffect(() => {
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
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
