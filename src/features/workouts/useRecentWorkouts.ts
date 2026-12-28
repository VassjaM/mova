import { useCallback, useEffect, useRef, useState } from 'react'
import type { Database } from '../../lib/database.types'
import { readUserCache, writeJson } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { onWorkoutSaved } from './outbox'
import { autoTitle } from './title'

export type WorkoutSummaryRow = Database['public']['Functions']['workout_summaries']['Returns'][number]

export const RECENT_KEY = 'mova.recentWorkouts'
const WEEKS_PER_PAGE = 4

interface Cache {
  userId: string
  rows: WorkoutSummaryRow[]
}

/** Own title, else the auto title from muscle groups (spec 06 §9.1). */
export function titleOfRow(row: Pick<WorkoutSummaryRow, 'title' | 'muscle_groups' | 'exercise_names' | 'set_count'> & { cardio?: WorkoutSummaryRow['cardio'] }): string {
  if (row.title) return row.title
  // The catalog cache is per user; read raw (the list itself is already the user's own)
  // No strength sets and cardio listed: a cardio-only workout is titled by its activities (spec 12 §11.4)
  const cardioOnly = (row.cardio?.length ?? 0) > 0 && (row.muscle_groups?.length ?? 0) === 0 && row.set_count === 0
  return autoTitle(row.muscle_groups ?? [], row.exercise_names ?? [], readAnyGroups(), cardioOnly)
}

function readAnyGroups() {
  try {
    const cache = JSON.parse(localStorage.getItem('mova.exercises') ?? 'null') as { groups?: { key: string; label: string; sortOrder: number }[] } | null
    return cache?.groups ?? []
  } catch {
    return []
  }
}

/** Title of a workout for the detail sheet's header, from the cached list (null = unknown yet). */
export function cachedWorkoutTitle(id: string): string | null {
  try {
    const cache = JSON.parse(localStorage.getItem(RECENT_KEY) ?? 'null') as Cache | null
    const row = cache?.rows.find((r) => r.id === id)
    return row ? titleOfRow(row) : null
  } catch {
    return null
  }
}

/** Ids of the cached first page, for callers that only need to know what the server has. */
export const readRecentIds = (userId: string): Set<string> => new Set((readUserCache<Cache>(RECENT_KEY, userId)?.rows ?? []).map((r) => r.id))

/**
 * Today's list (spec 06 §4.1): whole weeks, 4 per page, newest first. The first page is cached and
 * shown at once (stale-while-revalidate); it reloads after a save, an upload or a delete.
 */
const requestFirstPage = () => supabase!.rpc('workout_summaries', { p_weeks: WEEKS_PER_PAGE })
// A real promise: the Postgrest builder starts a NEW request on every .then, so it must be awaited exactly once here
type FirstPage = Promise<Awaited<ReturnType<typeof requestFirstPage>>>

// Today and Me both read this list (one for the ring, one for the blob's mood): concurrent INITIAL loads of the
// same user share one request. A reload after a change (save, upload, delete, retry) always starts a fresh
// request, so it can never get a list from before the change, and later callers then share that fresh one.
// Every save, upload or delete bumps `generation` once. Reloads caused by the same change (Today and Me both listen)
// share one fresh request; one that started before the change is never reused after it.
let generation = 0
onWorkoutSaved(() => {
  generation += 1
})
let inFlight: { userId: string; generation: number; startedAt: number; result: FirstPage } | null = null
function firstPageRequest(userId: string, reload: boolean): { startedAt: number; result: FirstPage } {
  if (inFlight && inFlight.userId === userId && (!reload || inFlight.generation === generation)) return inFlight
  const request = { userId, generation, startedAt: Date.now(), result: Promise.resolve(requestFirstPage()) }
  inFlight = request
  void request.result.finally(() => {
    if (inFlight === request) inFlight = null
  })
  return request
}

export function useRecentWorkouts(userId: string) {
  const [rows, setRows] = useState<WorkoutSummaryRow[]>(() => readUserCache<Cache>(RECENT_KEY, userId)?.rows ?? [])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() => (readUserCache<Cache>(RECENT_KEY, userId) ? 'ready' : 'loading'))
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [stale, setStale] = useState(false)
  // True once the list came from the network in this session (the cache alone may lag behind)
  const [fresh, setFresh] = useState(false)
  // When the last successful first-page request started: uploads finished before it are inside the rows
  const [fetchedAt, setFetchedAt] = useState<number | undefined>(undefined)
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  })

  const loadFirst = useCallback(async (reload: boolean) => {
    if (!supabase) return
    const { startedAt, result } = firstPageRequest(userId, reload)
    const { data, error } = await result
    if (error) {
      setStatus((s) => (s === 'loading' ? 'error' : s))
      setStale(true)
      return
    }
    setRows(data)
    setStatus('ready')
    setStale(false)
    setFresh(true)
    setFetchedAt(startedAt)
    setHasMore(new Set(data.map((r) => r.week_start)).size >= WEEKS_PER_PAGE)
    writeJson(RECENT_KEY, { userId, rows: data } satisfies Cache)
  }, [userId])

  useEffect(() => {
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadFirst(false)
    return onWorkoutSaved(() => void loadFirst(true))
  }, [loadFirst])

  const loadMore = async () => {
    if (!supabase || loadingMore) return
    const oldest = rowsRef.current.reduce<string | null>((min, r) => (min === null || r.week_start < min ? r.week_start : min), null)
    setLoadingMore(true)
    const { data, error } = await supabase.rpc('workout_summaries', { p_before_week: oldest, p_weeks: WEEKS_PER_PAGE })
    setLoadingMore(false)
    if (error) return
    setRows((current) => [...current, ...data])
    setHasMore(new Set(data.map((r) => r.week_start)).size >= WEEKS_PER_PAGE)
  }

  return {
    rows,
    status,
    stale,
    fresh,
    fetchedAt,
    hasMore,
    loadingMore,
    loadMore: () => void loadMore(),
    retry: () => {
      setStatus('loading')
      void loadFirst(true)
    },
  }
}
