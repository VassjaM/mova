import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { readStoredUser } from '../auth/profileCache'
import { readCatalogCache } from '../exercises/catalog'
import { onWorkoutSaved, recentUploads, useOutbox } from '../workouts/outbox'
import { ownExtraWorkouts } from '../workouts/ownPending'
import { readRecentIds } from '../workouts/useRecentWorkouts'
import { deviceTimeZone, localDateIn, weekStartOf } from '../workouts/week'
import { displayName, type CrewRow } from './crew'
import { clearCrewMemory } from './useCrewMember'

interface CrewCache {
  at: number
  weekStart: string
  rows: CrewRow[]
}

export const crewStore = createCacheStore<CrewCache>(CACHE_KEYS.crew)

/** The cache counts as fresh for this long while Crew is active (spec 08 §9.3). */
const FRESH_MS = 60_000

export type CrewLoadResult = 'ok' | 'offline' | 'invalidWeek' | 'failed'

async function fetchCrew(userId: string, weekStart: string): Promise<CrewLoadResult> {
  if (!supabase) return 'failed'
  if (!navigator.onLine) return 'offline'
  try {
    const { data, error } = await supabase.rpc('crew_overview', { p_week_start: weekStart })
    if (error) return error.message.includes('invalid_week') ? 'invalidWeek' : 'failed'
    // A late answer after a logout must not write another member's data back (spec 08 P6)
    if (readStoredUser()?.id !== userId) return 'failed'
    // Always replace, never merge: nothing of a deleted workout can survive in the cache
    crewStore.set(userId, { at: Date.now(), weekStart, rows: data })
    return 'ok'
  } catch {
    return 'offline'
  }
}

let inFlight: Promise<CrewLoadResult> | null = null
let waiting: Promise<CrewLoadResult> | null = null

/** One request at a time; any number of newer triggers share the single follow-up request. */
export function loadCrew(userId: string, weekStart: string): Promise<CrewLoadResult> {
  if (!inFlight) {
    inFlight = fetchCrew(userId, weekStart).finally(() => {
      inFlight = null
    })
    return inFlight
  }
  waiting ??= inFlight.then(() => {
    waiting = null
    return loadCrew(userId, weekStart)
  })
  return waiting
}

/** The viewer's local Monday, for callers outside React (Profile sheet). */
export const currentWeekStart = (): string => weekStartOf(localDateIn(deviceTimeZone(), new Date()))

/** After the sharing switch changed: drop the cache (it may hold stats the server now withholds) and reload. */
export function reloadCrew(userId: string): Promise<CrewLoadResult> {
  crewStore.clear()
  clearCrewMemory()
  return loadCrew(userId, currentWeekStart())
}

export type CrewStatus = 'loading' | 'ready' | 'offline' | 'invalidWeek'

/**
 * Crew data: cache at once, refreshed when Crew becomes active and the cache is older than 60 s
 * (or from another week), when the app returns to the foreground on Crew, and after your own
 * workout was saved or deleted (spec 08 §9.3). No polling, no Realtime.
 */
export function useCrew(userId: string, weekStart: string, active: boolean) {
  const cache = useCacheValue(crewStore, userId)
  const [lastResult, setLastResult] = useState<CrewLoadResult | null>(null)
  const cacheRef = useRef(cache)
  useEffect(() => {
    cacheRef.current = cache
  })

  const refresh = useCallback(async () => setLastResult(await loadCrew(userId, weekStart)), [userId, weekStart])

  const refreshIfOld = useCallback(() => {
    const c = cacheRef.current
    if (c && c.weekStart === weekStart && Date.now() - c.at < FRESH_MS) return
    void refresh()
  }, [refresh, weekStart])

  useEffect(() => {
    if (active) refreshIfOld()
  }, [active, refreshIfOld])

  useEffect(() => {
    if (!active) return
    const onVisible = () => {
      if (!document.hidden) refreshIfOld()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [active, refreshIfOld])

  // Own save or delete: no age check
  useEffect(() => onWorkoutSaved(() => void refresh()), [refresh])

  const failed = lastResult !== null && lastResult !== 'ok'
  const status: CrewStatus = cache
    ? 'ready'
    : lastResult === 'invalidWeek'
      ? 'invalidWeek'
      : failed
        ? 'offline'
        : 'loading'

  return {
    rows: cache?.rows ?? null,
    /** When the rows were fetched (ms), or null. */
    at: cache?.at ?? null,
    /** The cache belongs to an older week: counts must not be shown as this week's (spec 08 §4.1.5). */
    staleWeek: cache !== null && cache.weekStart !== weekStart,
    status,
    /** The last refresh failed while a cache is shown. */
    offline: cache !== null && failed,
    retry: () => {
      setLastResult(null)
      void refresh()
    },
  }
}

/** Device-side Crew memory (spec 08 §10). */
/** Version 2 added the cardio line (spec 12 §6.6): members who dismissed version 1 see the card once more. */
export const CREW_INTRO_VERSION = 2
export const crewIntroStore = createCacheStore<{ dismissed: true; v?: number }>(CACHE_KEYS.crewIntro)
/** The week whose "everyone hit their goal" moment this device has shown (spec 08 §9.4). */
export const crewMomentStore = createCacheStore<{ weekStart: string }>(CACHE_KEYS.crewMoment)

/** Rows loaded in this app session came from the network, not from an earlier session's cache. */
const SESSION_START = Date.now()
export const isNetworkFresh = (at: number | null): boolean => at !== null && at >= SESSION_START

/** Sheet title of a member: their name from the crew cache, "You" for yourself, else @username (spec 08 §3.1). */
export function memberTitle(username: string | undefined): string {
  if (!username) return 'Crew member'
  const user = readStoredUser()
  const row = user ? crewStore.get(user.id)?.rows.find((r) => r.username === username.toLowerCase()) : undefined
  if (!row) return `@${username}`
  return row.is_me ? 'You' : displayName(row)
}

/**
 * Dates of your own workouts of this week that the crew numbers lack (outbox, or uploaded after the
 * last crew refresh). The same rule as Today's ring, so your row never contradicts it (spec 08 S1).
 */
export function useOwnPendingDates(userId: string, weekStart: string, serverAt: number | null): string[] {
  const outbox = useOutbox()
  return useMemo(
    () =>
      ownExtraWorkouts({ outbox, uploads: recentUploads(), userId, weekStart, serverIds: readRecentIds(userId), serverAt: serverAt ?? undefined }).map((e) => e.date),
    [outbox, userId, weekStart, serverAt],
  )
}

/**
 * Cardio seconds of your own queued workouts of this week (outbox only; an upload a moment ago
 * has no payload left and shows with the next crew refresh). Cardio exercises come from the cached catalog.
 */
export function useOwnPendingCardioSec(userId: string, weekStart: string, serverAt: number | null): number {
  const outbox = useOutbox()
  return useMemo(() => {
    const cardioIds = new Set((readCatalogCache(userId)?.rows ?? []).filter((r) => r.kind === 'cardio').map((r) => r.id))
    if (cardioIds.size === 0) return 0
    const extra = new Set(
      ownExtraWorkouts({ outbox, uploads: recentUploads(), userId, weekStart, serverIds: readRecentIds(userId), serverAt: serverAt ?? undefined }).map((e) => e.id),
    )
    let sec = 0
    for (const item of outbox) {
      if (!extra.has(item.payload.id)) continue
      for (const e of item.payload.exercises) if (cardioIds.has(e.exercise_id)) for (const s of e.sets) sec += s.duration_sec ?? 0
    }
    return sec
  }, [outbox, userId, weekStart, serverAt])
}
