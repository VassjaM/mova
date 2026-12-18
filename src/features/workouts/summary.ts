/**
 * Summary numbers (spec 06 §9.4, §10.6). `setVolume` is the one volume formula of the client and
 * must match the `case` in the SQL function `workout_summaries`.
 */
import { formatNumber } from '../../lib/format'
import type { ExerciseKind, SetValues } from '../exercises/types'
import type { DraftExercise, WorkoutDraft } from './draft'
import { formatClock } from './suggest'
import { localDateIn } from './week'

/** weighted: weight x reps; bodyweight: (body weight + added) x reps, a missing value counts 0; timed: 0. */
export function setVolume(set: SetValues, bodyWeightKg: number | null): number {
  if (set.weightKg !== null) return set.weightKg * (set.reps ?? 0)
  if (set.reps !== null) return ((bodyWeightKg ?? 0) + (set.addedWeightKg ?? 0)) * set.reps
  return 0
}

export function exerciseVolume(ex: Pick<DraftExercise, 'sets'>, bodyWeightKg: number | null): number {
  return ex.sets.reduce((sum, s) => sum + setVolume(s, bodyWeightKg), 0)
}

export function workoutVolume(draft: Pick<WorkoutDraft, 'exercises'>, bodyWeightKg: number | null): number {
  return draft.exercises.reduce((sum, e) => sum + exerciseVolume(e, bodyWeightKg), 0)
}

/** Whole kg; thousands get a thin space from 10 000 ("12 450"), below that none ("4250"). */
export function formatVolume(kg: number): string {
  const rounded = Math.round(kg)
  const text = String(rounded)
  return rounded >= 10_000 ? text.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : text
}

export const exerciseCount = (draft: Pick<WorkoutDraft, 'exercises'>): number =>
  draft.exercises.filter((e) => e.sets.length > 0).length

export const hasBodyweightSets = (draft: Pick<WorkoutDraft, 'exercises'>): boolean =>
  draft.exercises.some((e) => e.kind === 'bodyweight' && e.sets.length > 0)

/** Start and finish as sent to the server: both only when both fall on the workout date (§10.6). */
export function workoutTimes(
  draft: Pick<WorkoutDraft, 'startedAt' | 'workoutDate' | 'timeZone'>,
  showTimes: boolean,
  finishedAt: Date,
): { startedAt: string; finishedAt: string } | null {
  if (!showTimes || !draft.workoutDate || !draft.timeZone) return null
  const started = new Date(draft.startedAt)
  if (finishedAt < started) return null
  const sameDay =
    localDateIn(draft.timeZone, started) === draft.workoutDate && localDateIn(draft.timeZone, finishedAt) === draft.workoutDate
  return sameDay ? { startedAt: started.toISOString(), finishedAt: finishedAt.toISOString() } : null
}

export const durationMinutes = (startedAt: string, finishedAt: string): number =>
  Math.max(Math.round((new Date(finishedAt).getTime() - new Date(startedAt).getTime()) / 60_000), 0)

/** "52" with unit "MIN", or "1:04" with unit "H" from 60 minutes on. */
export function formatDurationTile(minutes: number): { value: string; unit: string } {
  if (minutes < 60) return { value: String(minutes), unit: 'MIN' }
  return { value: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, unit: 'H' }
}

export interface Delta {
  text: string
  /** A gain shows in --text-hi, everything else in --text-mid (never gold, spec 06 §4.6.1). */
  gain: boolean
}

/** Top set: heavier weight (or added weight) wins, ties by reps; timed by duration. */
function topSet(sets: readonly SetValues[], kind: ExerciseKind): SetValues | null {
  if (sets.length === 0) return null
  const score = (s: SetValues) =>
    kind === 'timed' ? [s.durationSec ?? 0, 0] : kind === 'weighted' ? [s.weightKg ?? 0, s.reps ?? 0] : [s.addedWeightKg ?? 0, s.reps ?? 0]
  return sets.reduce((best, s) => {
    const [a1, a2] = score(s)
    const [b1, b2] = score(best)
    return a1 > b1 || (a1 === b1 && a2 > b2) ? s : best
  })
}

const signed = (n: number) => `${n > 0 ? '+' : '−'}${formatNumber(Math.abs(n))}`

/** "vs last time" of one exercise (body weight is deliberately not part of it, spec 06 §9.4). */
export function vsLastTime(ex: Pick<DraftExercise, 'sets' | 'last' | 'kind'>): Delta | null {
  const now = topSet(ex.sets, ex.kind)
  if (!now) return null
  const before = topSet(ex.last, ex.kind)
  if (!before) return { text: 'FIRST TIME', gain: false }
  if (ex.kind === 'timed') {
    const diff = (now.durationSec ?? 0) - (before.durationSec ?? 0)
    if (diff === 0) return { text: 'SAME', gain: false }
    return { text: `${diff > 0 ? '+' : '−'}${formatClock(Math.abs(diff))}`, gain: diff > 0 }
  }
  const weightOf = (s: SetValues) => (ex.kind === 'weighted' ? (s.weightKg ?? 0) : (s.addedWeightKg ?? 0))
  const weightDiff = weightOf(now) - weightOf(before)
  if (weightDiff !== 0) return { text: `${signed(weightDiff)} KG`, gain: weightDiff > 0 }
  const repsDiff = (now.reps ?? 0) - (before.reps ?? 0)
  if (repsDiff !== 0) return { text: `${signed(repsDiff)} REPS`, gain: repsDiff > 0 }
  return { text: 'SAME', gain: false }
}
