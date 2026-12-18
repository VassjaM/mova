/**
 * Optional, owner-only body weight (spec 06 §4.9, §9.1). It lives in `profiles_private`, never on
 * the crew-readable `profiles`. The current value is cached locally (`mova.bodyWeight`).
 */
import { useSyncExternalStore } from 'react'
import { readUserCache, writeJson } from '../../lib/storage'
import { supabase } from '../../lib/supabase'

export const BODY_WEIGHT_KEY = 'mova.bodyWeight'
export const BODY_WEIGHT_MIN = 30
export const BODY_WEIGHT_MAX = 300

interface Cache {
  userId: string
  at: number
  kg: number | null
}

/** Parses typed text ("78,5" or "78.46"): rounded to 0.1 kg, empty = not set, otherwise 30-300 kg. */
export function parseBodyWeight(text: string): { ok: true; kg: number | null } | { ok: false } {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return { ok: true, kg: null }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return { ok: false }
  const kg = Math.round(Number(trimmed) * 10) / 10
  return kg >= BODY_WEIGHT_MIN && kg <= BODY_WEIGHT_MAX ? { ok: true, kg } : { ok: false }
}

// ---- tiny store, so the overview and the summary read the value live ----
let cache: Cache | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function remember(userId: string, kg: number | null): void {
  cache = { userId, at: Date.now(), kg }
  writeJson(BODY_WEIGHT_KEY, cache)
  notify()
}

/** Cached value of this user (null = not set or unknown). */
export function cachedBodyWeight(userId: string): number | null {
  cache ??= readUserCache<Cache>(BODY_WEIGHT_KEY, userId)
  return cache?.userId === userId ? cache.kg : null
}

export const hasBodyWeightCache = (userId: string): boolean => {
  cache ??= readUserCache<Cache>(BODY_WEIGHT_KEY, userId)
  return cache?.userId === userId
}

let refreshedThisSession = false

/** Reads the server value into the cache. Returns false when the request failed (offline). */
export async function refreshBodyWeight(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('profiles_private').select('body_weight_kg').maybeSingle()
  if (error) return false
  refreshedThisSession = true
  remember(userId, data?.body_weight_kg ?? null)
  return true
}

/** Refresh once per app session when online (summary, start sheet), never blocks the UI. */
export function refreshBodyWeightOnce(userId: string): void {
  if (!refreshedThisSession && navigator.onLine) void refreshBodyWeight(userId)
}

export async function saveBodyWeight(userId: string, kg: number | null): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase
    .from('profiles_private')
    .upsert({ body_weight_kg: kg }, { onConflict: 'user_id' })
    .select('body_weight_kg')
    .single()
  if (error) return false
  remember(userId, data.body_weight_kg ?? null)
  return true
}

export function clearBodyWeightCache(): void {
  cache = null
  refreshedThisSession = false
  try {
    localStorage.removeItem(BODY_WEIGHT_KEY)
  } catch {
    // Nothing to clear
  }
  notify()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Current body weight (kg) or null. Does not fetch by itself. */
export function useBodyWeight(userId: string): number | null {
  return useSyncExternalStore(subscribe, () => cachedBodyWeight(userId), () => null)
}
