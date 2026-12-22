/**
 * Local workout draft (spec 06 §10.1). The pure functions never touch storage; `updateDraft`
 * applies one of them, writes synchronously (a crash right after a log loses nothing) and notifies
 * subscribers. One draft per device; other users never see it.
 */
import { useSyncExternalStore } from 'react'
import type { CardioMetric, CatalogExercise, ExerciseKind, IndoorOption, LastSets, SetValues } from '../exercises/types'
import { deviceTimeZone, localDateIn } from './week'

export const DRAFT_KEY = 'mova.workoutDraft'
const BROKEN_KEY = 'mova.workoutDraft.broken'
export const DEFAULT_REST_SEC = 90
export const DEFAULT_TARGET_SETS = 3
export const MAX_EXERCISES = 30
export const MAX_SETS_PER_EXERCISE = 50
export const MAX_TOTAL_SETS = 300 // the server raises too_many_sets above this

export interface DraftSet extends SetValues {
  loggedAt: string
}

export interface DraftExercise {
  exerciseId: string
  name: string // snapshot, so the screen works offline
  kind: ExerciseKind
  muscleGroup: string | null
  allowsAddedWeight: boolean
  /** Cardio only; drafts from before cardio have none (spec 12 §9.8). */
  cardioMetric?: CardioMetric | null
  indoorOption?: IndoorOption | null
  /** Global activity slug (cardio typo guard); missing for own activities and older drafts. */
  slug?: string | null
  targetSets: number
  restSec: number
  last: SetValues[]
  lastDate: string | null
  pending: SetValues | null
  sets: DraftSet[]
}

export type DraftSource = { kind: 'new' } | { kind: 'repeat'; workoutId: string } | { kind: 'routine'; routineId: string }

export interface WorkoutDraft {
  v: 1
  id: string
  userId: string
  startedAt: string
  workoutDate: string | null
  timeZone: string | null
  source: DraftSource
  updatedAt: string
  current: number
  /** `exerciseId` is the exercise whose set started the rest (optional: older drafts have none). */
  rest: { endsAt: string; totalSec: number; exerciseId?: string } | null
  title: string
  note: string
  bodyWeightKg: number | null
  exercises: DraftExercise[]
}

// ---------- pure helpers ----------

export const totalSets = (draft: WorkoutDraft): number => draft.exercises.reduce((n, e) => n + e.sets.length, 0)

export function exerciseFromCatalog(
  exercise: CatalogExercise,
  last: LastSets | undefined,
  restSec: number,
  targetSets?: number,
): DraftExercise {
  const lastSets = last?.sets ?? []
  return {
    exerciseId: exercise.id,
    name: exercise.name,
    kind: exercise.kind,
    muscleGroup: exercise.muscleGroup,
    allowsAddedWeight: exercise.allowsAddedWeight,
    cardioMetric: exercise.kind === 'cardio' ? (exercise.cardioMetric ?? 'time') : null,
    indoorOption: exercise.kind === 'cardio' ? (exercise.indoorOption ?? null) : null,
    slug: exercise.slug ?? null,
    // a cardio exercise has entries, not planned sets (spec 12 §6.2.1)
    targetSets: exercise.kind === 'cardio' ? 1 : (targetSets ?? (lastSets.length > 0 ? lastSets.length : DEFAULT_TARGET_SETS)),
    restSec,
    last: lastSets,
    lastDate: last?.date ?? null,
    pending: null,
    sets: [],
  }
}

export function createDraft(userId: string, exercises: DraftExercise[], source: DraftSource, now = new Date()): WorkoutDraft {
  return {
    v: 1,
    id: crypto.randomUUID(),
    userId,
    startedAt: now.toISOString(),
    workoutDate: null,
    timeZone: null,
    source,
    updatedAt: now.toISOString(),
    current: 0,
    rest: null,
    title: '',
    note: '',
    bodyWeightKg: null,
    exercises,
  }
}

function withExercise(draft: WorkoutDraft, index: number, change: (e: DraftExercise) => DraftExercise): WorkoutDraft {
  return { ...draft, exercises: draft.exercises.map((e, i) => (i === index ? change(e) : e)) }
}

export const setCurrent = (draft: WorkoutDraft, current: number): WorkoutDraft => ({
  ...draft,
  current: Math.min(Math.max(current, 0), Math.max(draft.exercises.length - 1, 0)),
})

export const setPending = (draft: WorkoutDraft, index: number, pending: SetValues | null): WorkoutDraft =>
  withExercise(draft, index, (e) => ({ ...e, pending }))

/** The first logged set dates the workout (local date + zone) and both stay fixed afterwards. */
export function logSet(draft: WorkoutDraft, index: number, values: SetValues, now: Date): WorkoutDraft {
  const zone = draft.timeZone ?? deviceTimeZone()
  const dated = draft.workoutDate !== null ? draft : { ...draft, workoutDate: localDateIn(zone, now), timeZone: zone }
  return withExercise(dated, index, (e) => {
    const sets = [...e.sets, { ...values, loggedAt: now.toISOString() }]
    return { ...e, sets, pending: null, targetSets: Math.max(e.targetSets, sets.length) }
  })
}

export const editSet = (draft: WorkoutDraft, index: number, setIndex: number, values: SetValues): WorkoutDraft =>
  withExercise(draft, index, (e) => ({
    ...e,
    sets: e.sets.map((s, i) => (i === setIndex ? { ...values, loggedAt: s.loggedAt } : s)),
  }))

/** Deleting the only set of the whole workout clears its date and week again. */
export function deleteSet(draft: WorkoutDraft, index: number, setIndex: number): WorkoutDraft {
  const next = withExercise(draft, index, (e) => ({ ...e, sets: e.sets.filter((_, i) => i !== setIndex) }))
  return totalSets(next) === 0 ? { ...next, workoutDate: null, timeZone: null } : next
}

/** Moves an exercise; the current index follows the exercise it pointed at. */
export function moveExercise(draft: WorkoutDraft, from: number, to: number): WorkoutDraft {
  if (from === to || to < 0 || to >= draft.exercises.length) return draft
  const exercises = [...draft.exercises]
  const [moved] = exercises.splice(from, 1)
  exercises.splice(to, 0, moved)
  let current = draft.current
  if (current === from) current = to
  else if (from < current && to >= current) current -= 1
  else if (from > current && to <= current) current += 1
  return { ...draft, exercises, current }
}

/** Removing the current exercise shows the next one (or the previous when it was last). */
export function removeExercise(draft: WorkoutDraft, index: number): WorkoutDraft {
  const exercises = draft.exercises.filter((_, i) => i !== index)
  let current = draft.current
  if (index < current) current -= 1
  current = Math.min(Math.max(current, 0), Math.max(exercises.length - 1, 0))
  const next = { ...draft, exercises, current }
  return totalSets(next) === 0 ? { ...next, workoutDate: null, timeZone: null } : next
}

export const addExercises = (draft: WorkoutDraft, added: DraftExercise[]): WorkoutDraft => ({
  ...draft,
  exercises: [...draft.exercises, ...added],
})

export const setTargetSets = (draft: WorkoutDraft, index: number, target: number): WorkoutDraft =>
  withExercise(draft, index, (e) => ({
    ...e,
    targetSets: Math.min(Math.max(target, e.sets.length, 1), MAX_SETS_PER_EXERCISE),
  }))

export const setRestSec = (draft: WorkoutDraft, index: number, restSec: number): WorkoutDraft =>
  withExercise(draft, index, (e) => ({ ...e, restSec }))

// ---------- storage ----------

let snapshot: WorkoutDraft | null = readDraft()
let saveFailing = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

function readDraft(): WorkoutDraft | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as WorkoutDraft
    if (parsed?.v !== 1 || typeof parsed.id !== 'string' || !Array.isArray(parsed.exercises)) throw new Error('bad draft')
    return parsed
  } catch (error) {
    // Never silently delete user data: keep the raw string aside
    console.error('Workout draft could not be read', error)
    try {
      if (raw) localStorage.setItem(BROKEN_KEY, raw)
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      // Storage unavailable
    }
    return null
  }
}

function write(draft: WorkoutDraft | null): void {
  snapshot = draft
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else localStorage.removeItem(DRAFT_KEY)
    saveFailing = false
  } catch (error) {
    // Keep going in memory; the focus screen shows a warning line
    console.error('Workout draft could not be saved', error)
    saveFailing = true
  }
  notify()
}

/** The stored draft of this user (null for another user's draft). */
export const getDraft = (userId: string): WorkoutDraft | null => (snapshot?.userId === userId ? snapshot : null)

/** True when any draft exists on this device, whoever owns it (logout check). */
export const hasDraftOf = (userId: string): boolean => getDraft(userId) !== null

export function saveDraft(draft: WorkoutDraft): void {
  // Another user's draft (left behind by an involuntary sign-out) is set aside, never silently overwritten
  if (snapshot && snapshot.userId !== draft.userId) {
    try {
      localStorage.setItem(BROKEN_KEY, JSON.stringify(snapshot))
    } catch {
      // Storage unavailable
    }
  }
  write({ ...draft, updatedAt: new Date().toISOString() })
}

export function updateDraft(change: (draft: WorkoutDraft) => WorkoutDraft): void {
  if (snapshot) saveDraft(change(snapshot))
}

export const clearDraft = (): void => write(null)

export const draftSaveFailing = (): boolean => saveFailing

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Another tab changed the draft: last write wins
  const onStorage = (event: StorageEvent) => {
    if (event.key !== DRAFT_KEY) return
    snapshot = readDraft()
    notify()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useDraft(userId: string): WorkoutDraft | null {
  return useSyncExternalStore(subscribe, () => getDraft(userId), () => null)
}

export function useDraftSaveFailing(): boolean {
  return useSyncExternalStore(subscribe, draftSaveFailing, () => false)
}
