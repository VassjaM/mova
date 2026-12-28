import { useCallback, useEffect, useRef, useState } from 'react'
import type { Database } from '../../lib/database.types'
import { readUserCache } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { onWorkoutSaved } from '../workouts/outbox'
import { RECENT_KEY, type WorkoutSummaryRow } from '../workouts/useRecentWorkouts'
import { monthGrid } from './calendar'

export type CalendarRow = Database['public']['Functions']['workout_summaries_between']['Returns'][number]

/** Months loaded in this app session (spec 07 §10); a save, upload or delete drops them. */
// Keyed by user and month: the maps hold volumes computed from body weight and must never cross accounts
const months = new Map<string, CalendarRow[]>()
const monthKey = (userId: string, month: string): string => `${userId}|${month}`
onWorkoutSaved(() => months.clear())

/** Dropped on logout (clearWorkoutCaches). */
export const clearCalendarMonths = (): void => months.clear()

/** Whether a month was already loaded in this visit (K1 plays only for months seen for the first time). */
export const monthLoaded = (userId: string, month: string): boolean => months.has(monthKey(userId, month))

export type MonthStatus = 'loading' | 'ready' | 'error'

/** The current month's grid can be drawn from the recent list cache when offline. */
function fromRecentCache(userId: string, gridStart: string, gridEnd: string): CalendarRow[] | null {
  const cache = readUserCache<{ userId: string; rows: WorkoutSummaryRow[] }>(RECENT_KEY, userId)
  if (!cache) return null
  return cache.rows.filter((r) => r.workout_date >= gridStart && r.workout_date <= gridEnd).map((r) => ({ ...r, created_at: '' }))
}

/** Workout summaries of a month's grid (Monday of the first row ... Sunday of the last). */
export function useCalendarMonth(userId: string, month: string, isCurrentMonth: boolean) {
  const { gridStart, gridEnd } = monthGrid(month)
  const [rows, setRows] = useState<CalendarRow[] | null>(() => months.get(monthKey(userId, month)) ?? null)
  const [status, setStatus] = useState<MonthStatus>(() => (months.has(monthKey(userId, month)) ? 'ready' : 'loading'))
  const [loadedMonth, setLoadedMonth] = useState(month)

  // A new month starts from what is known (state is adjusted during render, not in an effect)
  if (loadedMonth !== month) {
    setLoadedMonth(month)
    setRows(months.get(monthKey(userId, month)) ?? null)
    setStatus(months.has(monthKey(userId, month)) ? 'ready' : 'loading')
  }

  const shown = useRef(month)
  useEffect(() => {
    shown.current = month
  }, [month])

  const load = useCallback(async () => {
    if (!supabase) return setStatus('error')
    const { data, error } = await supabase.rpc('workout_summaries_between', { p_from: gridStart, p_to: gridEnd })
    if (error) return shown.current === month ? setStatus((s) => (s === 'ready' ? s : 'error')) : undefined
    // Always cache, but only paint when this month is still the one shown (a late response must not win)
    months.set(monthKey(userId, month), data)
    if (shown.current !== month) return
    setRows(data)
    setStatus('ready')
  }, [userId, month, gridStart, gridEnd])

  useEffect(() => {
    if (months.has(monthKey(userId, month))) return
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [userId, month, load])

  // A workout saved while the sheet is open: reload this month
  useEffect(
    () =>
      onWorkoutSaved(() => {
        void load()
      }),
    [load],
  )

  const fallback = rows === null && isCurrentMonth ? fromRecentCache(userId, gridStart, gridEnd) : null
  return {
    rows: rows ?? fallback,
    status: rows === null && fallback !== null ? ('ready' as const) : status,
    retry: () => {
      setStatus('loading')
      void load()
    },
  }
}
