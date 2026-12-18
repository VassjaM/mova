/**
 * Sparse, owner-only body weight log (spec 07 §4.9, §9.7). Entries have a date; between two entries
 * the earlier value holds (carry forward). Pure helpers first, then the cached store and the calls.
 * Volume of a workout uses the value in effect at the workout's date.
 */
import { useCallback, useEffect } from 'react'
import { CACHE_KEYS, createCacheStore, useCacheValue } from '../../lib/cacheStore'
import { removeKey } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { formatNumber } from '../../lib/format'

/** Phase 4 snapshot cache; no longer written, only removed on logout. */
export const LEGACY_BODY_WEIGHT_KEY = 'mova.bodyWeight'
export const BODY_WEIGHT_MIN = 30
export const BODY_WEIGHT_MAX = 300
export const BODY_WEIGHT_MIN_DATE = '2000-01-01'

export interface BodyWeightEntry {
  /** The user's local date, 'YYYY-MM-DD'. */
  measuredOn: string
  kg: number
}

/** Parses typed text ("78,5" or "78.46"): rounded to 0.1 kg, empty = not set, otherwise 30-300 kg. */
export function parseBodyWeight(text: string): { ok: true; kg: number | null } | { ok: false } {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return { ok: true, kg: null }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return { ok: false }
  const kg = Math.round(Number(trimmed) * 10) / 10
  return kg >= BODY_WEIGHT_MIN && kg <= BODY_WEIGHT_MAX ? { ok: true, kg } : { ok: false }
}

// ---------- pure helpers (entries sorted by date, oldest first) ----------

/** The entry in effect on a date: the latest on or before it; before the first entry the first one counts (spec 07 §0.1 P1). */
export function entryAt(entries: readonly BodyWeightEntry[], date: string): BodyWeightEntry | null {
  if (entries.length === 0) return null
  let found: BodyWeightEntry | null = null
  for (const entry of entries) {
    if (entry.measuredOn <= date) found = entry
    else break
  }
  return found ?? entries[0]
}

/** Body weight in effect at a date. Must equal the SQL function `body_weight_at`. */
export const bodyWeightAt = (entries: readonly BodyWeightEntry[], date: string): number | null => entryAt(entries, date)?.kg ?? null

/** The current entry = the latest date. */
export const currentEntry = (entries: readonly BodyWeightEntry[]): BodyWeightEntry | null => entries[entries.length - 1] ?? null

/** Change to the previous entry, rounded to 0.1: "−0.5 kg", "+1.0 kg", "±0". */
export function changeText(kg: number, previousKg: number): string {
  const diff = Math.round((kg - previousKg) * 10) / 10
  if (diff === 0) return '±0'
  return `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)} kg`
}

export const formatKg = (kg: number): string => formatNumber(Math.round(kg * 10) / 10)

// ---------- store and calls ----------

interface LogCache {
  at: number
  entries: BodyWeightEntry[]
}

const NONE: BodyWeightEntry[] = []

export const bodyWeightStore = createCacheStore<LogCache>(CACHE_KEYS.bodyWeightLog)

export function cachedBodyWeightLog(userId: string): BodyWeightEntry[] {
  return bodyWeightStore.get(userId)?.entries ?? []
}

/** Reads the log into the cache. Returns false when the request failed (offline). */
export async function loadBodyWeightLog(userId: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.from('body_weight_log').select('measured_on, body_weight_kg').order('measured_on')
  if (error) return false
  bodyWeightStore.set(userId, { at: Date.now(), entries: data.map((r) => ({ measuredOn: r.measured_on, kg: Number(r.body_weight_kg) })) })
  return true
}

let refreshedThisSession = false

/** Refresh once per app session when online (Start sheet, summary), never blocks the UI. */
export function refreshBodyWeightOnce(userId: string): void {
  if (!refreshedThisSession && navigator.onLine) {
    refreshedThisSession = true
    void loadBodyWeightLog(userId)
  }
}

export type BodyWeightResult = 'ok' | 'offline' | 'future' | 'failed'

/** Adds an entry, or edits one (`oldDate` = its current date; it may move to `date`). */
export async function saveBodyWeightEntry(userId: string, kg: number, date: string, oldDate: string | null): Promise<BodyWeightResult> {
  if (!supabase || !navigator.onLine) return 'offline'
  const { error } = await supabase.rpc('save_body_weight', { p_kg: kg, p_date: date, p_old_date: oldDate })
  if (error) return error.message.includes('date_in_future') ? 'future' : 'failed'
  await loadBodyWeightLog(userId)
  return 'ok'
}

export async function deleteBodyWeightEntry(userId: string, date: string): Promise<BodyWeightResult> {
  if (!supabase || !navigator.onLine) return 'offline'
  const { error } = await supabase.rpc('delete_body_weight', { p_date: date })
  if (error) return 'failed'
  await loadBodyWeightLog(userId)
  return 'ok'
}

export function clearBodyWeightCache(): void {
  refreshedThisSession = false
  bodyWeightStore.clear()
  removeKey(LEGACY_BODY_WEIGHT_KEY)
}

/** The log of the signed-in user: the cache at once, refreshed on mount. */
export function useBodyWeightLog(userId: string, options: { refresh?: boolean } = {}) {
  const cache = useCacheValue(bodyWeightStore, userId)
  const refresh = useCallback(() => loadBodyWeightLog(userId), [userId])
  const shouldRefresh = options.refresh ?? true
  useEffect(() => {
    if (shouldRefresh) void refresh()
  }, [refresh, shouldRefresh])
  return { entries: cache?.entries ?? NONE, known: cache !== null, refresh }
}
