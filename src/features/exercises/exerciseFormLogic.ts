import type { CardioMetric, ExerciseKind, MuscleGroup } from './types'

export interface FormOption<T extends string> {
  value: T
  label: string
  /** Second line of a TYPE / DISTANCE tile; muscle tiles have none. */
  hint?: string
  /** Spoken name when the visible label alone is not enough. */
  ariaLabel?: string
}

/** TYPE tiles (spec 18 §6.4.1). */
export const KIND_OPTIONS: readonly FormOption<ExerciseKind>[] = [
  { value: 'weighted', label: 'WEIGHTS', hint: 'kg × reps' },
  { value: 'bodyweight', label: 'BODYWEIGHT', hint: 'reps, + kg optional' },
  { value: 'timed', label: 'TIME', hint: 'hold, e.g. plank' },
  { value: 'cardio', label: 'CARDIO', hint: 'time, distance opt.' },
]

/** What an own cardio activity logs besides time (spec 12 §3); NONE is time only. */
export const DISTANCE_OPTIONS: readonly FormOption<CardioMetric>[] = [
  { value: 'km_pace', label: 'KM · PACE', hint: 'running, cycling' },
  { value: 'km_speed', label: 'KM · SPEED', hint: 'shown in km/h' },
  { value: 'm_pace100', label: 'METRES', hint: 'swim, row' },
  { value: 'time', label: 'NONE', hint: 'time only' },
]

/** Value of the NONE muscle tile: no group, listed under "Other". */
export const NO_GROUP = 'none'

/** Muscle tiles: the strength groups in sort order (cardio is never offered), then NONE. */
export function muscleOptions(groups: readonly MuscleGroup[]): FormOption<string>[] {
  const own = groups
    .filter((g) => g.key !== 'cardio')
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({ value: g.key, label: g.label.toUpperCase() }))
  return [...own, { value: NO_GROUP, label: 'NONE', ariaLabel: 'None, listed under Other' }]
}

/** Roving-tabindex arrow keys: next / previous wrap around, Home / End jump. Returns null for other keys. */
export function nextIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

// ---------- edit mode (spec 18 §6.4, §9.4, §11, §12) ----------

/** What is known about the use of an own exercise; decides the locked type and DELETE (the server is the authority). */
export type Usage =
  | { state: 'never' }
  | { state: 'logged'; sessions: number | null }
  /** In this device's draft or outbox: not saved on the server yet, but retyping or deleting would break it. */
  | { state: 'local' }
  /** No records cache (so "never logged" cannot be told apart from "not loaded"): treated as logged. */
  | { state: 'unknown' }

interface UsageInput {
  /** Cached `exercise_records` by exercise id; null = the cache is missing (not "no entry for this id"). */
  byExercise: Readonly<Record<string, { sessionCount: number }>> | null
  id: string
  /** In this device's draft or outbox. */
  inLocalWork: boolean
  /** The server just refused with `exercise_type_locked` / `exercise_in_use`. */
  serverRefused: boolean
}

export function exerciseUsage({ byExercise, id, inLocalWork, serverRefused }: UsageInput): Usage {
  const sessions = byExercise?.[id]?.sessionCount ?? 0
  if (sessions > 0) return { state: 'logged', sessions }
  if (serverRefused) return { state: 'logged', sessions: null }
  if (inLocalWork) return { state: 'local' }
  // An exercise that was never logged has no record row at all, so a missing entry is only meaningful with a cache
  if (byExercise === null) return { state: 'unknown' }
  return { state: 'never' }
}

const sessionsText = (n: number): string => `${n} ${n === 1 ? 'session' : 'sessions'}`

/** The read-only line under TYPE when it cannot be changed. */
export function lockedTypeNote(usage: Usage): string {
  switch (usage.state) {
    case 'logged':
      return usage.sessions === null ? 'Fixed: it was just logged.' : `Fixed: logged in ${sessionsText(usage.sessions)}.`
    case 'local':
      return "Fixed: it's in an unsaved workout."
    default:
      return "Fixed: can't check whether it was logged."
  }
}

/** The quiet line under DELETE EXERCISE, or in its place when delete is not possible. */
export function deleteNote(usage: Usage): string {
  switch (usage.state) {
    case 'never':
      return 'Gone for good. Only possible because it was never logged.'
    case 'logged':
      return usage.sessions === null ? "It was just logged, so it can't be deleted. Archive it instead." : `Logged in ${sessionsText(usage.sessions)}, so it can't be deleted. Archive it instead.`
    case 'local':
      return "Can't delete right now: it's in an unsaved workout."
    default:
      return "Can't delete right now: it can't be checked whether it was logged."
  }
}

/** Label of the second DELETE tap: it says how many routines lose the exercise. */
export function deleteArmedLabel(routineCount: number): string {
  return routineCount === 0 ? 'TAP AGAIN TO DELETE' : `TAP AGAIN · ALSO LEAVES ${routineCount} ${routineCount === 1 ? 'ROUTINE' : 'ROUTINES'}`
}

export const routinesUsing = (routines: readonly { exercises: readonly { exerciseId: string }[] }[], id: string): number => routines.filter((r) => r.exercises.some((e) => e.exerciseId === id)).length

/** Is the exercise in this device's workout draft or in a queued workout (spec 18 §6.4.2)? */
export function usedInLocalWork(
  draft: { exercises: readonly { exerciseId: string }[] } | null,
  outbox: readonly { userId: string; payload: { exercises: readonly { exercise_id: string }[] } }[],
  userId: string,
  id: string,
): boolean {
  if (draft?.exercises.some((e) => e.exerciseId === id)) return true
  return outbox.some((i) => i.userId === userId && i.payload.exercises.some((e) => e.exercise_id === id))
}

export type ManageError = 'duplicate' | 'type_locked' | 'in_use' | 'failed'

/** Maps a PostgREST error to what the member sees (spec 18 §9.4). Network errors have no code. */
export function manageErrorOf(error: { code?: string | null; message?: string | null }): ManageError {
  if (error.code === '23505') return 'duplicate'
  const message = error.message ?? ''
  if (message.includes('exercise_type_locked')) return 'type_locked'
  if (message.includes('exercise_in_use')) return 'in_use'
  return 'failed'
}

export const MANAGE_ERROR_TEXT: Record<ManageError, string> = {
  duplicate: 'You already have an exercise with this name.',
  type_locked: 'This exercise was just logged, so its type is fixed now.',
  in_use: "It was just logged, so it can't be deleted. Archive it instead.",
  failed: "Couldn't save. Check your connection.",
}

export type NameClash = { kind: 'active' } | { kind: 'archived'; id: string }

/**
 * Does the name collide with another own exercise (archived ones count, spec 18 M8)? Case-insensitive.
 * `activeNames` are lower case; the exercise being edited must not be in either list.
 */
export function nameClash(name: string, activeNames: readonly string[], archived: readonly { id: string; name: string }[]): NameClash | null {
  const wanted = name.trim().toLowerCase()
  if (!wanted) return null
  if (activeNames.includes(wanted)) return { kind: 'active' }
  const hit = archived.find((a) => a.name.trim().toLowerCase() === wanted)
  return hit ? { kind: 'archived', id: hit.id } : null
}

/** Everything the form edits. */
export interface FormValues {
  name: string
  kind: ExerciseKind
  allowsAdded: boolean
  metric: CardioMetric
  /** Muscle tile value: a group key or NO_GROUP. */
  group: string
}

export function valuesOf(exercise: { name: string; kind: ExerciseKind; allowsAddedWeight: boolean; cardioMetric?: CardioMetric | null; muscleGroup: string | null }): FormValues {
  return {
    name: exercise.name,
    kind: exercise.kind,
    allowsAdded: exercise.allowsAddedWeight,
    metric: exercise.cardioMetric ?? 'time',
    group: exercise.muscleGroup && exercise.kind !== 'cardio' ? exercise.muscleGroup : NO_GROUP,
  }
}

/** Columns for one update; type columns are only present when they changed (the 1.6.0 database refuses them). */
export interface ExerciseUpdate {
  name: string
  muscleGroup: string | null
  kind?: ExerciseKind
  allowsAddedWeight?: boolean
  cardioMetric?: CardioMetric | null
}

/**
 * The update that turns `original` into the form's values, or null when nothing changed.
 * A change of kind sends kind, muscle group, cardio metric and "+ kg" together so the table checks hold.
 */
export function updateOf(
  original: { name: string; kind: ExerciseKind; allowsAddedWeight: boolean; cardioMetric?: CardioMetric | null; muscleGroup: string | null },
  values: FormValues,
): ExerciseUpdate | null {
  const name = values.name.trim()
  const muscleGroup = values.kind === 'cardio' ? 'cardio' : values.group === NO_GROUP ? null : values.group
  const allowsAddedWeight = values.kind === 'bodyweight' && values.allowsAdded
  const cardioMetric = values.kind === 'cardio' ? values.metric : null
  const originalMetric = original.kind === 'cardio' ? (original.cardioMetric ?? 'time') : null

  const kindChanged = values.kind !== original.kind
  const addedChanged = allowsAddedWeight !== original.allowsAddedWeight
  const metricChanged = cardioMetric !== originalMetric
  if (name === original.name && muscleGroup === original.muscleGroup && !kindChanged && !addedChanged && !metricChanged) return null

  const update: ExerciseUpdate = { name, muscleGroup }
  if (kindChanged) {
    update.kind = values.kind
    update.allowsAddedWeight = allowsAddedWeight
    update.cardioMetric = cardioMetric
  } else {
    if (addedChanged) update.allowsAddedWeight = allowsAddedWeight
    if (metricChanged) update.cardioMetric = cardioMetric
  }
  return update
}

/** Read-only name of a TYPE (locked state): "Weights", "Bodyweight", ... */
export function kindName(kind: ExerciseKind): string {
  const label = KIND_OPTIONS.find((o) => o.value === kind)?.label ?? 'WEIGHTS'
  return label.charAt(0) + label.slice(1).toLowerCase()
}

/** Read-only name of a DISTANCE (locked state); m_pace500 only exists on global rowing activities. */
export function distanceName(metric: CardioMetric): string {
  if (metric === 'm_pace500') return 'METRES · PACE PER 500 M'
  return DISTANCE_OPTIONS.find((o) => o.value === metric)?.label ?? 'NONE'
}
