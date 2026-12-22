/**
 * Suggested values and "last time" (spec 06 §9.3). Pure, so the priority table can be checked by hand.
 */
import { formatClock, formatNumber } from '../../lib/format'
import { describeDistance, describeTime, formatDistance, formatEntryTime } from '../cardio/format'
import { indoorDefault, indoorSpoken, indoorTag } from '../cardio/indoor'
import type { CardioMetric, ExerciseKind, IndoorOption, SetValues } from '../exercises/types'
import type { DraftExercise } from './draft'

export const WEIGHT_STEP = 2.5
export const WEIGHT_GRID = 0.25
export const WEIGHT_MAX = 999.75
export const ADDED_MAX = 500
export const REPS_MAX = 999
export const SECONDS_STEP = 5
export const SECONDS_MIN = 5
export const SECONDS_MAX = 3600
/** First-time time of a cardio entry (spec 12 §6.2.1). */
export const CARDIO_DEFAULT_SEC = 1800

/** What the cardio formatters need besides the values: the activity's metric and switch. */
export interface CardioContext {
  metric: CardioMetric
  option: IndoorOption | null
}

/** The cardio context of an exercise, undefined for every other kind. */
export const cardioContext = (e: { kind: ExerciseKind; cardioMetric?: CardioMetric | null; indoorOption?: IndoorOption | null }): CardioContext | undefined =>
  e.kind === 'cardio' ? { metric: e.cardioMetric ?? 'time', option: e.indoorOption ?? null } : undefined

export const emptyValues = (): SetValues => ({ reps: null, weightKg: null, addedWeightKg: null, durationSec: null, distanceM: null, indoor: null })

/** First-time defaults (spec 06 §9.3 priority 5). */
export function defaultValues(kind: ExerciseKind): SetValues {
  if (kind === 'weighted') return { ...emptyValues(), weightKg: 20, reps: 8 }
  if (kind === 'bodyweight') return { ...emptyValues(), reps: 10 }
  if (kind === 'cardio') return { ...emptyValues(), durationSec: CARDIO_DEFAULT_SEC }
  return { ...emptyValues(), durationSec: 30 }
}

/** Cardio: time always, distance only for distance metrics, the switch only where the activity has one. */
export function normalizeCardio(cardio: CardioContext, v: SetValues): SetValues {
  return {
    ...emptyValues(),
    durationSec: v.durationSec ?? CARDIO_DEFAULT_SEC,
    distanceM: cardio.metric === 'time' ? null : (v.distanceM ?? null),
    indoor: cardio.option ? (v.indoor ?? indoorDefault(cardio.option)) : null,
  }
}

/** normalizeValues for a whole exercise (cardio needs its metric and switch). */
export function normalizeForExercise(
  ex: { kind: ExerciseKind; allowsAddedWeight: boolean; cardioMetric?: CardioMetric | null; indoorOption?: IndoorOption | null },
  v: SetValues,
): SetValues {
  const cardio = cardioContext(ex)
  return cardio ? normalizeCardio(cardio, v) : normalizeValues(ex.kind, ex.allowsAddedWeight, v)
}

/** Keeps only the fields of the kind, and stores 0 added weight as null. */
export function normalizeValues(kind: ExerciseKind, allowsAddedWeight: boolean, v: SetValues): SetValues {
  if (kind === 'weighted') return { ...emptyValues(), weightKg: v.weightKg ?? 20, reps: v.reps ?? 8 }
  if (kind === 'bodyweight') {
    const added = allowsAddedWeight && v.addedWeightKg ? v.addedWeightKg : null
    return { ...emptyValues(), reps: v.reps ?? 10, addedWeightKg: added }
  }
  if (kind === 'cardio') return normalizeCardio({ metric: 'time', option: null }, v)
  return { ...emptyValues(), durationSec: v.durationSec ?? 30 }
}

export function valuesEqual(a: SetValues | undefined, b: SetValues | undefined): boolean {
  if (!a || !b) return false
  return (
    a.reps === b.reps &&
    a.weightKg === b.weightKg &&
    (a.addedWeightKg ?? null) === (b.addedWeightKg ?? null) &&
    a.durationSec === b.durationSec &&
    (a.distanceM ?? null) === (b.distanceM ?? null) &&
    (a.indoor ?? null) === (b.indoor ?? null)
  )
}

/** Suggestion for the next set of an exercise (priorities 1-5). */
export function suggestValues(ex: DraftExercise): SetValues {
  const fit = (v: SetValues) => normalizeForExercise(ex, v)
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

/** Cardio entry: "5.20 km · 28:30", "20:00"; the non-default switch side is appended (" · treadmill"). */
export function formatCardioEntry(v: SetValues, cardio: CardioContext, withTag = true): string {
  const parts: string[] = []
  if (v.distanceM) parts.push(formatDistance(v.distanceM, cardio.metric))
  parts.push(formatEntryTime(v.durationSec ?? 0))
  const tag = withTag ? indoorTag(cardio.option, v.indoor) : null
  if (tag) parts.push(tag)
  return parts.join(' · ')
}

/** Compact text of a set: "80 × 8", "12 reps", "+10 kg × 8", "0:45", cardio "5.20 km · 28:30" (spec 06 §4.2, §4.4.2; spec 12 §6.2.1). */
export function formatValues(v: SetValues, kind: ExerciseKind, cardio?: CardioContext): string {
  if (kind === 'cardio') return formatCardioEntry(v, cardio ?? { metric: 'time', option: null })
  if (kind === 'timed') return formatClock(v.durationSec ?? 0)
  if (kind === 'weighted') return `${formatNumber(v.weightKg ?? 0)} × ${v.reps ?? 0}`
  if (v.addedWeightKg) return `+${formatNumber(v.addedWeightKg)} kg × ${v.reps ?? 0}`
  return `${v.reps ?? 0} reps`
}

/** Spoken text of a set for chips and the hold button. */
export function describeValues(v: SetValues, kind: ExerciseKind, cardio?: CardioContext): string {
  if (kind === 'cardio') {
    const c = cardio ?? { metric: 'time' as const, option: null }
    const parts = [v.distanceM ? `${describeDistance(v.distanceM, c.metric)} in ${describeTime(v.durationSec ?? 0)}` : describeTime(v.durationSec ?? 0)]
    const side = indoorSpoken(c.option, v.indoor)
    if (side) parts.push(side)
    return parts.join(', ')
  }
  if (kind === 'timed') return `${v.durationSec ?? 0} seconds`
  if (kind === 'weighted') return `${formatNumber(v.weightKg ?? 0)} kilograms, ${v.reps ?? 0} reps`
  if (v.addedWeightKg) return `${v.reps ?? 0} reps, plus ${formatNumber(v.addedWeightKg)} kilograms`
  return `${v.reps ?? 0} reps`
}

/** Short form for "LAST TIME": "80 × 8", "+10 × 8" (spec 06 §9.3). */
export function formatLastTime(v: SetValues, kind: ExerciseKind, cardio?: CardioContext): string {
  if (kind === 'cardio') return formatCardioEntry(v, cardio ?? { metric: 'time', option: null }, false)
  if (kind === 'bodyweight' && v.addedWeightKg) return `+${formatNumber(v.addedWeightKg)} × ${v.reps ?? 0}`
  if (kind === 'bodyweight') return `${v.reps ?? 0} reps`
  return formatValues(v, kind, cardio)
}
