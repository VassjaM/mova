/**
 * Exercise favourites (spec 13 §6.5, §11.3): private, optimistic and offline-safe.
 * The server state is cached per user; a star tap becomes a wish in a small queue that is sent
 * at once and again whenever the app is online and visible (OutboxSync).
 */
import { useMemo, useSyncExternalStore } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { readJson, removeKey, writeJson } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { applyOps, setOp, settleOp, type FavouriteOps } from './favouritesLogic'

const QUEUE_KEY = 'mova.favouritesQueue'
const REQUEST_TIMEOUT_MS = 15_000

interface FavouritesCache {
  at: number
  ids: string[]
}
export const favouritesStore = createCacheStore<FavouritesCache>(CACHE_KEYS.favourites)

// ---------- queue ----------

interface Queue {
  userId: string
  ops: FavouriteOps
}
const NO_OPS: FavouriteOps = {}
let queue: Queue | null = readJson<Queue>(QUEUE_KEY)
const listeners = new Set<() => void>()

function commit(next: Queue | null): void {
  queue = next
  if (next && Object.keys(next.ops).length > 0) writeJson(QUEUE_KEY, next)
  else removeKey(QUEUE_KEY)
  listeners.forEach((l) => l())
}

const opsOf = (userId: string): FavouriteOps => (queue && queue.userId === userId ? queue.ops : NO_OPS)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Manual logout: the wishes of this phone go with the rest of the local data. */
export const clearFavouritesQueue = (): void => commit(null)

/** The favourite exercise ids of the signed-in member: server state with queued wishes on top. */
export function useFavourites(userId: string): ReadonlySet<string> {
  const cache = useCacheValue(favouritesStore, userId)
  const ops = useSyncExternalStore(
    subscribe,
    () => opsOf(userId),
    () => NO_OPS,
  )
  return useMemo(() => applyOps(cache?.ids ?? [], ops), [cache, ops])
}

// ---------- server ----------

/** PostgREST / Postgres codes for "the migration has not run yet". */
const MISSING = /^(PGRST202|PGRST205|42P01|42883)$/

/** Reads the own favourites into the cache. Tolerates a missing table (spec 13 §6.5.4 step 8). */
let readGeneration = 0

export async function refreshFavourites(userId: string): Promise<boolean> {
  if (!supabase) return false
  const mine = ++readGeneration
  const { data, error } = await supabase.from('exercise_favourites').select('exercise_id')
  // A read that started before a wish was settled (or before a logout) is stale: drop it
  if (error || mine !== readGeneration) return false
  favouritesStore.set(userId, { at: Date.now(), ids: data.map((r) => r.exercise_id) })
  return true
}

let refreshedThisSession = false

/** After a logout or an ended session: the next list that opens reads the favourites again. */
export function resetFavouritesSession(): void {
  refreshedThisSession = false
  readGeneration++
}

/** Once per app session when online; sent next to the records refresh. Never blocks. */
export function refreshFavouritesOnce(userId: string): void {
  if (refreshedThisSession || !navigator.onLine) return
  refreshedThisSession = true
  void refreshFavourites(userId)
}

type Outcome = 'sent' | 'wait' | 'refused'

async function sendOp(id: string, on: boolean): Promise<Outcome> {
  if (!supabase) return 'wait'
  // Any unexpected exception (old Safari without AbortSignal.timeout, a library error) keeps the wish
  try {
    const { error, status } = await supabase
      .rpc('set_exercise_favourite', { p_exercise_id: id, p_favourite: on })
      .abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS))
    if (!error) return 'sent'
    const code = error.code ?? ''
    // Network trouble, timeouts, 5xx, a paused project, an expired session, a missing migration: wait
    // 408 / 429: a timeout or rate limit says nothing about the wish itself
    if (status === 401 || status === 408 || status === 429 || MISSING.test(code)) return 'wait'
    // The server says no (RLS 42501, invalid input 22023 / P0001): the wish can never succeed
    return /^(P0001|23\d{3}|42501|22\d{3})$/.test(code) || (status >= 400 && status < 500) ? 'refused' : 'wait'
  } catch {
    return 'wait'
  }
}

/** Keeps the cached server state in step with a wish the server has accepted. */
function applyToCache(userId: string, id: string, on: boolean): void {
  // No cache yet (first use, offline start): begin from an empty one so the star does not flicker off
  const cache = favouritesStore.get(userId) ?? { at: 0, ids: [] }
  const ids = new Set(cache.ids)
  if (on) ids.add(id)
  else ids.delete(id)
  favouritesStore.set(userId, { at: cache.at, ids: [...ids] })
}

let flushing: Promise<void> | null = null
// A tap that came in while a flush ran: one more pass right after it
let again = false

/** One flush at a time; wishes go out one after the other (spec 13 §6.5.4 steps 3-6). */
export function flushFavourites(userId: string): Promise<void> {
  if (flushing) {
    again = true
    return flushing
  }
  flushing = (async () => {
    try {
      const tried = new Map<string, boolean>()
      let reread = false
      for (;;) {
        const next = Object.entries(opsOf(userId)).find(([id, on]) => tried.get(id) !== on)
        if (!next) break
        const [id, on] = next
        tried.set(id, on)
        const outcome = await sendOp(id, on)
        if (outcome === 'wait') break // offline: try again later
        if (outcome === 'sent') {
          applyToCache(userId, id, on)
          readGeneration++ // reads already on their way predate this wish
        }
        // Only removed when the wish did not change while the call ran
        if (queue && queue.userId === userId) commit({ userId, ops: settleOp(queue.ops, id, on) })
        reread = true
      }
      // A refused wish falls back to the server state, an accepted one confirms it
      if (reread) await refreshFavourites(userId)
    } finally {
      flushing = null
      if (again) {
        again = false
        void flushFavourites(userId)
      }
    }
  })()
  return flushing
}

/** An exercise was deleted: its star and any queued wish go with it (spec 18 §9.4). */
export function forgetFavourite(userId: string, id: string): void {
  readGeneration++ // a read already on its way may still list it
  const cache = favouritesStore.get(userId)
  if (cache) favouritesStore.set(userId, { at: cache.at, ids: cache.ids.filter((x) => x !== id) })
  if (queue && queue.userId === userId && id in queue.ops) {
    const { [id]: _gone, ...rest } = queue.ops
    commit({ userId, ops: rest })
  }
}

/** Star tap: the wish shows at once everywhere, then goes to the server. */
export function toggleFavourite(userId: string, exerciseId: string, on: boolean): void {
  commit({ userId, ops: setOp(opsOf(userId), exerciseId, on) })
  void flushFavourites(userId)
}
