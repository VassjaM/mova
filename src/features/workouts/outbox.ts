/**
 * Upload queue for finished workouts (spec 06 §10.2, §10.3). SAVE appends here first, then flushes;
 * the client-made workout id makes every retry idempotent.
 */
import { useSyncExternalStore } from 'react'
import { LAST_SETS_KEY, LAST_WORKOUT_KEY, readLastSetsCache } from '../exercises/catalog'
import type { LastSets, SetValues } from '../exercises/types'
import { readJson, writeJson } from '../../lib/storage'
import type { Json } from '../../lib/database.types'
import { supabase } from '../../lib/supabase'
import type { WorkoutDraft } from './draft'
import { cardioPartsOfDraft, workoutMeta } from '../cardio/meta'
import { strengthSetCount, workoutTimes, workoutVolume } from './summary'
import { weekStartOf } from './week'

export const OUTBOX_KEY = 'mova.workoutOutbox'
const REQUEST_TIMEOUT_MS = 15_000

export interface SaveWorkoutPayload {
  id: string
  workout_date: string
  time_zone: string
  title: string | null
  note: string | null
  started_at: string | null
  finished_at: string | null
  /** Phase 4 snapshot; the new client omits it, the server reads the body weight log (spec 07 §9.7). */
  body_weight_kg?: number | null
  /** The routine this workout started from (spec 07 §9.4); the server drops a foreign or deleted one. */
  routine_id?: string | null
  exercises: {
    exercise_id: string
    sets: {
      reps: number | null
      weight_kg: number | null
      added_weight_kg: number | null
      duration_sec: number | null
      /** Cardio only: integer metres and the indoor switch; null for strength sets (spec 12 §9.8). */
      distance_m: number | null
      indoor: boolean | null
      logged_at: string
    }[]
  }[]
}

export interface OutboxItem {
  userId: string
  payload: SaveWorkoutPayload
  /** Own or auto title, for the "NOT UPLOADED" card. */
  title: string
  /** "18 sets · 4250 kg" (the date is composed from the payload, so "Today" never goes stale). */
  meta: string
  weekStart: string
  status: 'pending' | 'rejected'
  /** Server error code when rejected. */
  error?: string
}

const gridWeight = (kg: number | null) => (kg === null ? null : Math.round(kg * 4) / 4)

/** Builds the exact JSON for `save_workout` from a draft (title and note trimmed, empty exercises dropped). */
export function buildPayload(
  draft: WorkoutDraft,
  options: { showTimes: boolean; finishedAt: Date },
): SaveWorkoutPayload {
  const times = workoutTimes(draft, options.showTimes, options.finishedAt)
  return {
    id: draft.id,
    workout_date: draft.workoutDate ?? '',
    time_zone: draft.timeZone ?? '',
    title: draft.title.trim() || null,
    note: draft.note.trim() || null,
    started_at: times?.startedAt ?? null,
    finished_at: times?.finishedAt ?? null,
    routine_id: draft.source.kind === 'routine' ? draft.source.routineId : null,
    exercises: draft.exercises
      .filter((e) => e.sets.length > 0)
      .map((e) => ({
        exercise_id: e.exerciseId,
        sets: e.sets.map((s) => ({
          reps: s.reps,
          weight_kg: gridWeight(s.weightKg),
          added_weight_kg: gridWeight(s.addedWeightKg),
          duration_sec: s.durationSec,
          distance_m: s.distanceM ?? null,
          indoor: s.indoor ?? null,
          logged_at: s.loggedAt,
        })),
      })),
  }
}

export function buildOutboxItem(draft: WorkoutDraft, payload: SaveWorkoutPayload, title: string, bodyWeightKg: number | null): OutboxItem {
  const sets = strengthSetCount(draft)
  // Same as-of value as the summary (spec 07 §9.7)
  const volume = workoutVolume(draft, bodyWeightKg)
  return {
    userId: draft.userId,
    payload,
    title,
    meta: workoutMeta(sets, volume, cardioPartsOfDraft(draft.exercises)),
    weekStart: weekStartOf(payload.workout_date),
    status: 'pending',
  }
}


// ---------- storage + subscription ----------

let items: OutboxItem[] = readJson<OutboxItem[]>(OUTBOX_KEY) ?? []
const listeners = new Set<() => void>()
const savedListeners = new Set<() => void>()

/** Keeps the queue in memory and in storage; returns false when storage refused the write (full or blocked). */
function commit(next: OutboxItem[]): boolean {
  items = next
  let stored = true
  try {
    if (next.length > 0) localStorage.setItem(OUTBOX_KEY, JSON.stringify(next))
    else localStorage.removeItem(OUTBOX_KEY)
  } catch (error) {
    console.error('Workout outbox could not be stored', error)
    stored = false
  }
  listeners.forEach((l) => l())
  return stored
}

export const readOutbox = (): OutboxItem[] => items

export const enqueue = (item: OutboxItem): boolean => commit([...items.filter((i) => i.payload.id !== item.payload.id), item])

const patch = (id: string, change: Partial<OutboxItem>): void =>
  void commit(items.map((i) => (i.payload.id === id ? { ...i, ...change } : i)))

export const discardOutboxItem = (id: string): void => void commit(items.filter((i) => i.payload.id !== id))

/** Removes this user's queued workouts (manual logout). */
export const clearOutboxOf = (userId: string): void => void commit(items.filter((i) => i.userId !== userId))

export const hasOutboxOf = (userId: string): boolean => items.some((i) => i.userId === userId)

/** Called after a workout reached the server, so Today can reload its list. */
export function onWorkoutSaved(listener: () => void): () => void {
  savedListeners.add(listener)
  return () => {
    savedListeners.delete(listener)
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== OUTBOX_KEY) return
    items = readJson<OutboxItem[]>(OUTBOX_KEY) ?? []
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useOutbox(): OutboxItem[] {
  return useSyncExternalStore(subscribe, readOutbox, readOutbox)
}

// ---------- sending ----------

/** A workout this session uploaded; lets Today and Crew bridge the round trip until their lists refresh. */
export interface UploadedWorkout {
  id: string
  userId: string
  weekStart: string
  date: string
  at: number
}
const UPLOADS_KEPT = 20
let uploads: UploadedWorkout[] = []
export const recentUploads = (): readonly UploadedWorkout[] => uploads
/** A deleted workout must stop counting at once, not linger until the lists refresh. */
export const forgetUpload = (id: string): void => {
  uploads = uploads.filter((u) => u.id !== id)
}

export type SendResult = 'saved' | 'pending' | 'rejected'

/** Keeps "last time" and "repeat last" right without a refetch (spec 06 §10.3). */
function updateCaches(userId: string, payload: SaveWorkoutPayload): void {
  const previous = readLastSetsCache(userId)
  const byExercise: Record<string, LastSets> = { ...previous?.byExercise }
  for (const e of payload.exercises) {
    byExercise[e.exercise_id] = {
      date: payload.workout_date,
      sets: e.sets.map(
        (s): SetValues => ({
          reps: s.reps,
          weightKg: s.weight_kg,
          addedWeightKg: s.added_weight_kg,
          durationSec: s.duration_sec,
          distanceM: s.distance_m,
          indoor: s.indoor,
        }),
      ),
    }
  }
  writeJson(LAST_SETS_KEY, { userId, at: Date.now(), byExercise })
  writeJson(LAST_WORKOUT_KEY, {
    userId,
    workoutId: payload.id,
    title: payload.title,
    workoutDate: payload.workout_date,
    exercises: payload.exercises.map((e) => ({ exerciseId: e.exercise_id, sets: e.sets.length })),
  })
}

async function sendOne(item: OutboxItem): Promise<SendResult> {
  if (!supabase) return 'pending'
  // Any unexpected exception (old Safari without AbortSignal.timeout, a polyfill, a library error)
  // must leave the item pending instead of breaking the flow
  try {
    const { error, status } = await supabase
      .rpc('save_workout', { p_workout: item.payload as unknown as Json })
      .abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS))
    if (!error) {
      // Logged first, so a render triggered by the discard already sees the upload
      uploads = [...uploads, { id: item.payload.id, userId: item.userId, weekStart: item.weekStart, date: item.payload.workout_date, at: Date.now() }].slice(-UPLOADS_KEPT)
      discardOutboxItem(item.payload.id)
      updateCaches(item.userId, item.payload)
      savedListeners.forEach((l) => l())
      // Older queued items follow at once (spec 06 §10.3 step 4)
      void flushOutbox(item.userId)
      return 'saved'
    }
    // Network trouble, timeouts, 5xx, a paused project or an expired session: keep waiting.
    // 401 (session refreshing) and PGRST202 (migration not run yet) always wait, whatever the code says.
    const code = error.code ?? ''
    // 408 / 429 (timeout, rate limit) say nothing about the workout: wait too
    const waits = status === 401 || status === 408 || status === 429 || code === 'PGRST202'
    const serverRejected = !waits && (/^(P0001|23\d{3}|42501|22\d{3}|22P02)$/.test(code) || (status >= 400 && status < 500))
    if (!serverRejected) return 'pending'
    console.error('save_workout rejected', error)
    patch(item.payload.id, { status: 'rejected', error: code === 'P0001' ? error.message : code || 'rejected' })
    return 'rejected'
  } catch (error) {
    console.error('save_workout failed', error)
    return 'pending'
  }
}

let flushing: Promise<void> | null = null

/** One flush at a time; items go out one after the other. Rejected items wait for the user. */
export function flushOutbox(userId: string): Promise<void> {
  flushing ??= (async () => {
    try {
      for (const item of items.filter((i) => i.userId === userId && i.status === 'pending')) {
        if ((await sendOne(item)) === 'pending') break // offline: try again later
      }
    } finally {
      flushing = null
    }
  })()
  return flushing
}

/** TRY AGAIN on a rejected item. */
export async function retryItem(id: string): Promise<SendResult> {
  const item = items.find((i) => i.payload.id === id)
  if (!item) return 'saved'
  patch(id, { status: 'pending', error: undefined })
  return sendOne({ ...item, status: 'pending' })
}

/**
 * SAVE: queue first, then send. `queued` is false when storage refused the write: the caller must
 * then keep the draft, because the workout lives only in memory.
 */
export function saveToOutbox(item: OutboxItem): { queued: boolean; sending: Promise<SendResult> } {
  const queued = enqueue(item)
  return { queued, sending: sendOne(item) }
}

/** Tells Today that the list changed (a save, an upload or a delete) so it reloads. */
export const emitWorkoutsChanged = (): void => savedListeners.forEach((l) => l())
