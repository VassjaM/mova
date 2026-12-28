/**
 * A per-user cache in localStorage with a tiny subscribe API, so screens read it with
 * useSyncExternalStore and refresh it in the background (stale-while-revalidate, spec 07 §10).
 * Every entry carries the user id; a value of another user is never returned.
 */
import { useSyncExternalStore } from 'react'
import { readUserCache, removeKey, writeJson } from './storage'

export interface CacheStore<T> {
  key: string
  /** The cached value of this user, or null. */
  get(userId: string): (T & { userId: string }) | null
  set(userId: string, value: T): void
  clear(): void
  subscribe(listener: () => void): () => void
}

const stores: CacheStore<never>[] = []

/** Removes the data of every store (logout, spec 07 §10). */
export function clearAllCacheStores(): void {
  for (const store of stores) store.clear()
}

export function createCacheStore<T extends object>(key: string): CacheStore<T> {
  let memo: (T & { userId: string }) | null | undefined
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())

  const store: CacheStore<T> = {
    key,
    get(userId) {
      if (memo === undefined || (memo !== null && memo.userId !== userId)) {
        memo = readUserCache<T & { userId: string }>(key, userId)
      }
      return memo && memo.userId === userId ? memo : null
    },
    set(userId, value) {
      memo = { ...value, userId }
      writeJson(key, memo)
      notify()
    },
    clear() {
      memo = undefined
      removeKey(key)
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
  stores.push(store as unknown as CacheStore<never>)
  return store
}

/** Cached value of the signed-in user; re-renders on every change of the store. */
export function useCacheValue<T extends object>(store: CacheStore<T>, userId: string): (T & { userId: string }) | null {
  return useSyncExternalStore(
    store.subscribe,
    () => store.get(userId),
    () => null,
  )
}

/** localStorage keys of the phase 5 caches (spec 07 §10); all are cleared on logout. */
export const CACHE_KEYS = {
  weeklyGoal: 'mova.weeklyGoal',
  goalCelebrated: 'mova.goalCelebrated',
  stats: 'mova.stats',
  records: 'mova.records',
  progress: 'mova.progress',
  routines: 'mova.routines',
  bodyWeightLog: 'mova.bodyWeightLog',
  crew: 'mova.crew', // other members' aggregates (spec 08 §10)
  crewIntro: 'mova.crewIntro',
  crewMoment: 'mova.crewMoment',
  wrapped: 'mova.wrapped', // own year stats, only inside the 1 Dec - 31 Jan window (spec 09 §11)
  wrappedSeen: 'mova.wrappedSeen',
  archivedExercises: 'mova.archivedExercises', // own archived exercises (spec 18 §11)
  favourites: 'mova.favourites', // server state of the own exercise favourites (spec 13 §11.3)
} as const
