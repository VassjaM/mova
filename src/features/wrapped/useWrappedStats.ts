import { useEffect, useState } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { supabase } from '../../lib/supabase'
import { readStoredUser } from '../auth/profileCache'
import { parseStats, type WrappedStats } from './engine/stats'
import { wrappedYearFor } from './window'

interface WrappedCache {
  at: number
  year: number
  stats: WrappedStats
}

export const wrappedStore = createCacheStore<WrappedCache>(CACHE_KEYS.wrapped)
/** Written when the outro of the REAL Wrapped was reached on this device (spec 09 §11). */
export const wrappedSeenStore = createCacheStore<{ year: number }>(CACHE_KEYS.wrappedSeen)

/** The cache counts as fresh for the Today prefetch for this long (spec 09 §6.5). */
const PREFETCH_MS = 6 * 60 * 60 * 1000

export type WrappedLoadResult = 'ok' | 'offline' | 'closed' | 'failed'

/**
 * Removes the Wrapped data when the window is closed or the cache is from another year
 * (spec 09 §11, Q2): nothing stays on the device after 31 January.
 */
export function purgeWrappedIfClosed(today: string): void {
  const year = wrappedYearFor(today)
  const user = readStoredUser()
  const cached = user ? wrappedStore.get(user.id) : null
  if (year === null || (cached && cached.year !== year)) {
    wrappedStore.clear()
    wrappedSeenStore.clear()
  }
}

async function fetchWrapped(userId: string, year: number): Promise<WrappedLoadResult> {
  if (!supabase) return 'failed'
  if (!navigator.onLine) return 'offline'
  try {
    // In parallel; a crew call that fails only drops the crew slide
    const [own, crew] = await Promise.all([
      supabase.rpc('get_wrapped_stats', { p_year: year }),
      supabase.rpc('wrapped_crew_stats', { p_year: year }).then(
        (r) => (r.error ? null : r.data),
        () => null,
      ),
    ])
    if (own.error) {
      if (own.error.message.includes('wrapped_closed')) {
        wrappedStore.clear()
        wrappedSeenStore.clear()
        return 'closed'
      }
      return 'failed'
    }
    // A late answer after a logout must not write the data back
    if (readStoredUser()?.id !== userId) return 'failed'
    const stats = parseStats({ ...(own.data as Record<string, unknown>), crew })
    if (!stats) return 'failed'
    wrappedStore.set(userId, { at: Date.now(), year, stats })
    return 'ok'
  } catch {
    return 'offline'
  }
}

/** Today prefetch: only when the cache is missing or older than 6 h (spec 09 §6.5). */
export function prefetchWrapped(userId: string, year: number): void {
  const cached = wrappedStore.get(userId)
  if (cached && cached.year === year && Date.now() - cached.at < PREFETCH_MS) return
  void fetchWrapped(userId, year)
}

export type WrappedStatus = 'loading' | 'ready' | 'closed' | 'offline'

/**
 * The Wrapped data: the cache at once, refreshed in the background. Fresh data apply on the next
 * open (the page freezes the story it started with).
 */
export function useWrappedStats(userId: string, year: number | null) {
  const cache = useCacheValue(wrappedStore, userId)
  const stats = cache && cache.year === year ? cache.stats : null
  const [result, setResult] = useState<WrappedLoadResult | null>(null)

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (year === null) return
    let cancelled = false
    void fetchWrapped(userId, year).then((r) => {
      if (!cancelled) setResult(r)
    })
    return () => {
      cancelled = true
    }
  }, [userId, year, attempt])

  const status: WrappedStatus = result === 'closed' || year === null ? 'closed' : stats ? 'ready' : result === null ? 'loading' : 'offline'
  return {
    stats,
    status,
    retry: () => {
      setResult(null)
      setAttempt((n) => n + 1)
    },
  }
}
