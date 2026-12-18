/**
 * Personal records (spec 07 §9.2, Q5). Pure functions: no storage, no network.
 * A record needs at least one earlier session of the exercise (the first session is the baseline)
 * and must beat the best so far; a tie is not a record. Body weight is never part of a record.
 */
import { formatClock, formatNumber } from '../../lib/format'
import type { ExerciseKind, SetValues } from '../exercises/types'

export type PrType = 'weight' | 'e1rm' | 'reps' | 'added' | 'duration'

/** Display order of record types; the first beaten type names a record in one-line places. */
export const PR_ORDER: readonly PrType[] = ['weight', 'e1rm', 'reps', 'added', 'duration']

/** All-time bests before the current workout (from `exercise_records`). */
export interface Bests {
  sessionCount: number
  lastDate: string | null
  weightKg: number | null
  weightReps: number | null
  e1rmKg: number | null
  reps: number | null
  addedKg: number | null
  addedReps: number | null
  durationSec: number | null
}

export const EMPTY_BESTS: Bests = {
  sessionCount: 0,
  lastDate: null,
  weightKg: null,
  weightReps: null,
  e1rmKg: null,
  reps: null,
  addedKg: null,
  addedReps: null,
  durationSec: null,
}

const round2 = (n: number): number => Math.round(n * 100) / 100

/** Epley estimate from sets of 1-12 reps; must equal the SQL function `e1rm_kg`. */
export function e1rmKg(weight: number | null, reps: number | null): number | null {
  if (weight === null || reps === null || reps < 1 || reps > 12) return null
  // Integer hundredths like SQL numeric (weight is on the 0.25 grid): the division is the only rounding step
  return reps === 1 ? weight : Math.round((Math.round(weight * 100) * (30 + reps)) / 30) / 100
}

/** Record types a kind can set (spec 07 §9.2). */
export function prTypesFor(kind: ExerciseKind, allowsAddedWeight: boolean): PrType[] {
  if (kind === 'weighted') return ['weight', 'e1rm']
  if (kind === 'timed') return ['duration']
  return allowsAddedWeight ? ['reps', 'added'] : ['reps']
}

/** The value a set has for one record type (null = the set does not count for it). */
function valueOf(set: SetValues, type: PrType): number | null {
  switch (type) {
    case 'weight':
      return set.weightKg
    case 'e1rm':
      return e1rmKg(set.weightKg, set.reps)
    case 'reps':
      return set.reps
    case 'added':
      return set.addedWeightKg !== null && set.addedWeightKg > 0 ? set.addedWeightKg : null
    case 'duration':
      return set.durationSec
  }
}

function bestOf(bests: Bests, type: PrType): number | null {
  switch (type) {
    case 'weight':
      return bests.weightKg
    case 'e1rm':
      return bests.e1rmKg
    case 'reps':
      return bests.reps
    case 'added':
      return bests.addedKg
    case 'duration':
      return bests.durationSec
  }
}

/** Reps done with the record value (for "× 3"); only weight and extra weight carry reps. */
function repsAt(type: PrType, set: SetValues): number | null {
  return type === 'weight' || type === 'added' ? set.reps : null
}

export interface LiveRecord {
  /** Index of the set that holds this workout's record (gold chip), the earliest on a tie. */
  index: number
  /** Types that set holds as a record, in PR_ORDER. */
  types: PrType[]
}

/** Per type: index of the set with the best value among sets that beat `bests` (ties: earliest). */
function holders(bests: Bests, sets: readonly SetValues[], types: readonly PrType[]): Map<PrType, number> {
  const result = new Map<PrType, number>()
  if (bests.sessionCount === 0) return result
  for (const type of types) {
    const base = round2(bestOf(bests, type) ?? 0)
    let top = base
    sets.forEach((set, index) => {
      const value = valueOf(set, type)
      if (value === null) return
      const rounded = round2(value)
      if (rounded > top) {
        top = rounded
        result.set(type, index)
      }
    })
  }
  return result
}

/**
 * The set that currently holds this workout's record (gold chip, spec 07 §4.5), or null. At most
 * one set per exercise: the holder of the first record type in PR_ORDER. A later better set takes
 * the gold from an earlier one; editing or deleting a set simply recomputes.
 */
export function liveRecordSet(bests: Bests, sets: readonly SetValues[], kind: ExerciseKind, allowsAddedWeight: boolean): LiveRecord | null {
  const types = prTypesFor(kind, allowsAddedWeight)
  const held = holders(bests, sets, types)
  for (const type of PR_ORDER) {
    const index = held.get(type)
    if (index === undefined) continue
    return { index, types: PR_ORDER.filter((t) => held.get(t) === index) }
  }
  return null
}

export interface NewRecord {
  type: PrType
  value: number
  reps: number | null
  /** The best before this workout (null = none, e.g. no extra weight before). */
  previous: number | null
}

/** Records of a finished workout for the summary: one line per beaten type with the best value. */
export function workoutRecords(bests: Bests, sets: readonly SetValues[], kind: ExerciseKind, allowsAddedWeight: boolean): NewRecord[] {
  const types = prTypesFor(kind, allowsAddedWeight)
  const held = holders(bests, sets, types)
  const records: NewRecord[] = []
  for (const type of PR_ORDER) {
    const index = held.get(type)
    if (index === undefined) continue
    const set = sets[index]
    records.push({ type, value: valueOf(set, type) ?? 0, reps: repsAt(type, set), previous: bestOf(bests, type) })
  }
  return records
}

/** Folds the sets of a just-saved workout into the bests, so the next workout compares against it. */
export function mergeBests(bests: Bests | undefined, sets: readonly SetValues[], date: string): Bests {
  const next: Bests = { ...(bests ?? EMPTY_BESTS), sessionCount: (bests?.sessionCount ?? 0) + 1, lastDate: date }
  for (const set of sets) {
    const weight = valueOf(set, 'weight')
    if (weight !== null && (next.weightKg === null || weight > next.weightKg || (weight === next.weightKg && (set.reps ?? 0) > (next.weightReps ?? 0)))) {
      next.weightKg = weight
      next.weightReps = set.reps
    }
    const e1rm = valueOf(set, 'e1rm')
    if (e1rm !== null && (next.e1rmKg === null || e1rm > next.e1rmKg)) next.e1rmKg = e1rm
    if (set.reps !== null && (next.reps === null || set.reps > next.reps)) next.reps = set.reps
    const added = valueOf(set, 'added')
    if (added !== null && (next.addedKg === null || added > next.addedKg || (added === next.addedKg && (set.reps ?? 0) > (next.addedReps ?? 0)))) {
      next.addedKg = added
      next.addedReps = set.reps
    }
    if (set.durationSec !== null && (next.durationSec === null || set.durationSec > next.durationSec)) next.durationSec = set.durationSec
  }
  return next
}

// ---------- text ----------

/** E1RM is shown rounded to 0.5 kg (spec 07 §4.4.1). */
export const displayE1rm = (kg: number): number => Math.round(kg * 2) / 2

const TYPE_NAME: Record<PrType, string> = {
  weight: 'heaviest weight',
  e1rm: 'estimated one-rep max',
  reps: 'most reps',
  added: 'heaviest extra weight',
  duration: 'longest hold',
}

/** Spoken name of the first record type (hold announcement, chip label). */
export const prTypeName = (type: PrType): string => TYPE_NAME[type]

function valueText(type: PrType, value: number): string {
  switch (type) {
    case 'weight':
      return `${formatNumber(value)} kg`
    case 'e1rm':
      return `${formatNumber(displayE1rm(value))} kg`
    case 'reps':
      return `${formatNumber(value)}`
    case 'added':
      return `+${formatNumber(value)} kg`
    case 'duration':
      return formatClock(value)
  }
}

const SHORT_NAME: Record<PrType, string> = {
  weight: 'Heaviest',
  e1rm: 'Est. 1RM',
  reps: 'Most reps',
  added: 'Extra weight',
  duration: 'Longest hold',
}

/** "102.5 kg × 3" (value only, with the reps when the type carries them). */
export function recordValue(type: PrType, value: number, reps: number | null): string {
  const base = valueText(type, value)
  return reps !== null && (type === 'weight' || type === 'added') ? `${base} × ${reps}` : base
}

/** "Heaviest 102.5 kg × 3" without the "was" part. */
export const recordHeadline = (r: Pick<NewRecord, 'type' | 'value' | 'reps'>): string => `${SHORT_NAME[r.type]} ${recordValue(r.type, r.value, r.reps)}`

/** The "(was 100)" part; empty when there was nothing before. */
export function previousText(type: PrType, previous: number | null): string {
  if (previous === null) return ''
  return `(was ${type === 'weight' || type === 'e1rm' ? formatNumber(type === 'e1rm' ? displayE1rm(previous) : previous) : valueText(type, previous).replace(' kg', '')})`
}

/** Spoken value of a record for the hold announcement, e.g. "102.5 kilograms". */
export function spokenRecord(type: PrType, set: SetValues): string {
  const value = valueOf(set, type) ?? 0
  switch (type) {
    case 'weight':
      return `${formatNumber(value)} kilograms`
    case 'e1rm':
      return `${formatNumber(displayE1rm(value))} kilograms`
    case 'reps':
      return `${formatNumber(value)} reps`
    case 'added':
      return `${formatNumber(value)} kilograms extra weight`
    case 'duration':
      return `${formatClock(value)} minutes`
  }
}

/** True when this set has a value for the type (used to describe the chip for screen readers). */
export const setHasRecordType = (set: SetValues, type: PrType): boolean => valueOf(set, type) !== null
