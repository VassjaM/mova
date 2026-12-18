/**
 * Suggested values and "last time" (spec 06 §9.3). Pure, so the priority table can be checked by hand.
 */
import { formatNumber } from '../../lib/format'
import type { ExerciseKind, SetValues } from '../exercises/types'
import type { DraftExercise } from './draft'

export const WEIGHT_STEP = 2.5
export const WEIGHT_GRID = 0.25
export const WEIGHT_MAX = 999.75
export const ADDED_MAX = 500
export const REPS_MAX = 999
export const SECONDS_STEP = 5
export const SECONDS_MIN = 5
export const SECONDS_MAX = 3600

export const emptyValues = (): SetValues => ({ reps: null, weightKg: null, addedWeightKg: null, durationSec: null })

/** First-time defaults (spec 06 §9.3 priority 5). */
export function defaultValues(kind: ExerciseKind): SetValues {
  if (kind === 'weighted') return { ...emptyValues(), weightKg: 20, reps: 8 }
  if (kind === 'bodyweight') return { ...emptyValues(), reps: 10 }
  return { ...emptyValues(), durationSec: 30 }
}

/** Keeps only the fields of the kind, and stores 0 added weight as null. */
export function normalizeValues(kind: ExerciseKind, allowsAddedWeight: boolean, v: SetValues): SetValues {
  if (kind === 'weighted') return { ...emptyValues(), weightKg: v.weightKg ?? 20, reps: v.reps ?? 8 }
  if (kind === 'bodyweight') {
    const added = allowsAddedWeight && v.addedWeightKg ? v.addedWeightKg : null
    return { ...emptyValues(), reps: v.reps ?? 10, addedWeightKg: added }
  }
  return { ...emptyValues(), durationSec: v.durationSec ?? 30 }
}

export function valuesEqual(a: SetValues | undefined, b: SetValues | undefined): boolean {
  if (!a || !b) return false
  return (
    a.reps === b.reps &&
    a.weightKg === b.weightKg &&
    (a.addedWeightKg ?? null) === (b.addedWeightKg ?? null) &&
    a.durationSec === b.durationSec
  )
}

/** Suggestion for the next set of an exercise (priorities 1-5). */
export function suggestValues(ex: DraftExercise): SetValues {
  const fit = (v: SetValues) => normalizeValues(ex.kind, ex.allowsAddedWeight, v)
  if (ex.pending) return fit(ex.pending) // 1: values the user already set for this set
  const done = ex.sets
  const n = done.length + 1
  if (done.length === 0) return ex.last[0] ? fit(ex.last[0]) : fit(defaultValues(ex.kind)) // 2 / 5
  const lastDone = done[done.length - 1]
  // 3: following last time's progression (e.g. a pyramid)
  if (ex.last[n - 1] && valuesEqual(lastDone, ex.last[n - 2])) return fit(ex.last[n - 1])
  return fit(lastDone) // 4: the current working values
}

/** "LAST TIME" reference for the set about to be logged: L[n-1], else L[last], else null (FIRST TIME). */
export function lastTimeFor(ex: DraftExercise, setNumber = ex.sets.length + 1): SetValues | null {
  return ex.last[setNumber - 1] ?? ex.last[ex.last.length - 1] ?? null
}

export function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = Math.round(totalSec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Compact text of a set: "80 × 8", "12 reps", "+10 kg × 8", "0:45" (spec 06 §4.2, §4.4.2). */
export function formatValues(v: SetValues, kind: ExerciseKind): string {
  if (kind === 'timed') return formatClock(v.durationSec ?? 0)
  if (kind === 'weighted') return `${formatNumber(v.weightKg ?? 0)} × ${v.reps ?? 0}`
  if (v.addedWeightKg) return `+${formatNumber(v.addedWeightKg)} kg × ${v.reps ?? 0}`
  return `${v.reps ?? 0} reps`
}

/** Spoken text of a set for chips and the hold button. */
export function describeValues(v: SetValues, kind: ExerciseKind): string {
  if (kind === 'timed') return `${v.durationSec ?? 0} seconds`
  if (kind === 'weighted') return `${formatNumber(v.weightKg ?? 0)} kilograms, ${v.reps ?? 0} reps`
  if (v.addedWeightKg) return `${v.reps ?? 0} reps, plus ${formatNumber(v.addedWeightKg)} kilograms`
  return `${v.reps ?? 0} reps`
}

/** Short form for "LAST TIME": "80 × 8", "+10 × 8" (spec 06 §9.3). */
export function formatLastTime(v: SetValues, kind: ExerciseKind): string {
  if (kind === 'bodyweight' && v.addedWeightKg) return `+${formatNumber(v.addedWeightKg)} × ${v.reps ?? 0}`
  if (kind === 'bodyweight') return `${v.reps ?? 0} reps`
  return formatValues(v, kind)
}
