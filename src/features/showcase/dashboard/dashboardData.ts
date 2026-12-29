/**
 * Made-up training of the dashboard persona (spec 20 §9.5) and the numbers every view reads from it.
 * Pure: no storage, no network. Data is defined per (week w, weekday d), w = 0 being the current week,
 * so every visitor sees the same pattern. All views are sums over the same days, so they always agree.
 */
import type { PrType } from '../../progress/records'
import { addDays, weekStartOf } from '../../workouts/week.ts'
import { scopedRng, type Rng } from '../../wrapped/engine/rng.ts'

export type Range = '12w' | '12m'
export type Muscle = 'Legs' | 'Back' | 'Chest' | 'Shoulders' | 'Arms' | 'Core'

const MUSCLES: readonly Muscle[] = ['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core']

export interface Workout {
  kind: 'strength' | 'run' | 'ride'
  seconds: number
  volumeKg: number
  metres: number
  sets: number
  muscles: Partial<Record<Muscle, number>>
}

export interface Day {
  date: string
  workouts: Workout[]
}

export interface Totals {
  workouts: number
  volumeKg: number
  seconds: number
  cardioM: number
}

export interface Period extends Totals {
  from: string
  to: string
}

export interface HeatCell {
  date: string
  count: number
  /** 'before': ahead of the range, not drawn and not counted. 'future': after today. */
  state: 'day' | 'before' | 'future'
}

export interface HeatColumn {
  from: string
  cells: HeatCell[]
  goalMet: boolean
}

export interface DashboardRecord {
  key: string
  exercise: string
  type: PrType
  value: number
  reps: number | null
  date: string
}

export interface RangeData {
  range: Range
  from: string
  today: string
  /** 12 periods, oldest first. */
  periods: Period[]
  totals: Totals
  before: Totals
  columns: HeatColumn[]
  trainedDays: number
  totalDays: number
  metWeeks: number
  /** Days with 2 or more workouts (gold in the heatmap): in the range, and per period. */
  doubleDays: number
  periodDoubleDays: number[]
  muscles: { muscle: Muscle; sets: number }[]
  /** Newest first. */
  records: DashboardRecord[]
}

export const WEEKLY_GOAL = 3
export const PERIODS = 12
/** Oldest week generated: the 12 months before the last 12 months reach about two years back. */
const MAX_WEEK = 105

// ---------- story ----------

const BREAK_WEEKS = [30, 31] // holiday
const SICK_WEEK = 7 // one workout only
const RAMP_UP = { from: 45, to: 52 } // the slow start
const THIN_SPELL = { from: 12, to: 23 } // a patchy stretch, so the latest 12 weeks show progress against it
const FIRST_YEAR_END = 52 // older weeks were less regular
const RIDE_RECORD_M = 42_000

/** Monday to Sunday; 'mixed' is strength or a long run. */
const TEMPLATE = ['strength', 'cardio', 'rest', 'strength', 'rest', 'mixed', 'rest'] as const

/** Split by weekday: legs on Monday, push on Thursday, pull else. Shares of the sets of one workout. */
const SPLITS: Record<'legs' | 'push' | 'pull', Partial<Record<Muscle, number>>> = {
  legs: { Legs: 0.55, Back: 0.25, Core: 0.2 },
  push: { Chest: 0.5, Shoulders: 0.25, Arms: 0.15, Legs: 0.1 },
  pull: { Back: 0.5, Arms: 0.3, Shoulders: 0.1, Legs: 0.1 },
}

interface RecordSlot extends Omit<DashboardRecord, 'date'> {
  w: number
  d: number
  /** The workout that must exist on that day. */
  workout: 'strength' | { kind: 'run' | 'ride'; metres: number; seconds: number }
}

/** The persona's standing records; squat, bench press and the long run match the other stages. */
const RECORDS: readonly RecordSlot[] = [
  { key: 'squat', exercise: 'Squat', type: 'weight', value: 120, reps: 5, w: 1, d: 0, workout: 'strength' },
  { key: 'bench', exercise: 'Bench press', type: 'weight', value: 85, reps: 8, w: 2, d: 3, workout: 'strength' },
  { key: 'run', exercise: 'Running', type: 'distance', value: 15200, reps: null, w: 6, d: 5, workout: { kind: 'run', metres: 15200, seconds: 5180 } },
  { key: 'deadlift', exercise: 'Deadlift', type: 'weight', value: 150, reps: 3, w: 12, d: 5, workout: 'strength' },
  { key: 'ride', exercise: 'Cycling', type: 'distance', value: RIDE_RECORD_M, reps: null, w: 18, d: 1, workout: { kind: 'ride', metres: RIDE_RECORD_M, seconds: 5760 } },
  { key: 'pullup', exercise: 'Pull-up', type: 'added', value: 10, reps: 6, w: 26, d: 5, workout: 'strength' },
]

// ---------- generator ----------

const between = (rng: Rng, min: number, max: number, step = 1): number => min + step * Math.floor(rng() * (Math.floor((max - min) / step) + 1))
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))

/** Whole sets per muscle: round down, then hand the rest to the largest fractions. */
function splitSets(sets: number, shares: Partial<Record<Muscle, number>>): Partial<Record<Muscle, number>> {
  const parts = MUSCLES.filter((m) => shares[m]).map((muscle) => ({ muscle, exact: sets * shares[muscle]! }))
  let rest = sets - parts.reduce((n, p) => n + Math.floor(p.exact), 0)
  const result: Partial<Record<Muscle, number>> = {}
  for (const p of [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    result[p.muscle] = Math.floor(p.exact) + (rest-- > 0 ? 1 : 0)
  }
  return result
}

function strength(rng: Rng, w: number, d: number): Workout {
  const sets = between(rng, 16, 24)
  // About 0.4 % more per week towards today
  const volume = 4000 * 1.004 ** -w + (rng() - 0.5) * 800
  return {
    kind: 'strength',
    seconds: between(rng, 50, 75) * 60,
    volumeKg: clamp(Math.round(volume / 5) * 5, 2800, 4600),
    metres: 0,
    sets,
    muscles: splitSets(sets, SPLITS[d === 0 ? 'legs' : d === 3 ? 'push' : 'pull']),
  }
}

const cardio = (kind: 'run' | 'ride', metres: number, seconds: number): Workout => ({ kind, metres, seconds, volumeKg: 0, sets: 0, muscles: {} })

/** A run of 4:48 to 5:45 /km or a ride. None is as long as the record run or ride. */
function cardioSession(rng: Rng, { long = false, ride = false }): Workout {
  if (ride) {
    const metres = between(rng, 20_000, RIDE_RECORD_M - 500, 500)
    return cardio('ride', metres, Math.round((metres / between(rng, 22, 28)) * 3.6))
  }
  const metres = long ? between(rng, 10_000, 14_500, 100) : between(rng, 5000, 9500, 100)
  return cardio('run', metres, Math.round((metres / 1000) * between(rng, 289, 345)))
}

const within = (w: number, spell: { from: number; to: number }): boolean => w >= spell.from && w <= spell.to

/** Chance of skipping a planned day: the story of the year. */
function skipChance(w: number): number {
  if (within(w, RAMP_UP)) return 0.2 + (w - RAMP_UP.from + 1) * 0.07
  if (within(w, THIN_SPELL)) return 0.22
  if (w > FIRST_YEAR_END) return 0.25
  // The latest 12 weeks are the most regular ones
  return w < THIN_SPELL.from ? 0.05 : 0.15
}

function workoutsOn(w: number, d: number): Workout[] {
  if (BREAK_WEEKS.includes(w)) return []
  const rng = scopedRng('show-dashboard', `w${w}d${d}`)
  const planned = TEMPLATE[d]!
  const skipped = rng() < skipChance(w)
  // Alternating by week, not by chance: every stretch then has its share of long runs and rides
  const long = planned === 'mixed' && w % 2 === 1
  const kind = planned === 'mixed' ? (long ? 'cardio' : 'strength') : planned

  // The sick week keeps its Monday only
  if (w === SICK_WEEK) return d === 0 ? [strength(rng, w, d)] : []

  const record = RECORDS.find((r) => r.w === w && r.d === d)
  if (record) {
    const { workout } = record
    return [workout === 'strength' ? strength(rng, w, d) : cardio(workout.kind, workout.metres, workout.seconds)]
  }
  // The current week is never empty once it has begun
  const forced = w === 0 && d === 0
  if (kind === 'rest' || (skipped && !forced)) return []
  const workouts = [kind === 'strength' ? strength(rng, w, d) : cardioSession(rng, { long, ride: planned === 'cardio' && w % 4 === 2 })]
  // A few double days a year
  if (rng() < 0.025) workouts.push(kind === 'strength' ? cardioSession(rng, {}) : strength(rng, w, d))
  return workouts
}

/** Every day from the oldest generated week up to today, oldest first. */
export function generateDays(today: string): Day[] {
  const weekStart = weekStartOf(today)
  const days: Day[] = []
  for (let w = MAX_WEEK; w >= 0; w--) {
    for (let d = 0; d < 7; d++) {
      const date = addDays(weekStart, -7 * w + d)
      if (date > today) break
      days.push({ date, workouts: workoutsOn(w, d) })
    }
  }
  return days
}

// ---------- aggregates ----------

/** First day of the month `back` months before the month of `date`. */
function monthStart(date: string, back: number): string {
  const month = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 - back
  return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}-01`
}

const inSpan = (days: readonly Day[], from: string, to: string): Day[] => days.filter((day) => day.date >= from && day.date <= to)

function sum(list: readonly Totals[]): Totals {
  const total: Totals = { workouts: 0, volumeKg: 0, seconds: 0, cardioM: 0 }
  for (const item of list) {
    total.workouts += item.workouts
    total.volumeKg += item.volumeKg
    total.seconds += item.seconds
    total.cardioM += item.cardioM
  }
  return total
}

const totalsOfDays = (days: readonly Day[]): Totals =>
  sum(days.flatMap((day) => day.workouts).map((w) => ({ workouts: 1, volumeKg: w.volumeKg, seconds: w.seconds, cardioM: w.metres })))

/** 12 weeks or calendar months, oldest first. `back` = 1 gives the 12 before those. */
export function periods(days: readonly Day[], today: string, range: Range, back = 0): Period[] {
  const weekStart = weekStartOf(today)
  return Array.from({ length: PERIODS }, (_, i) => {
    const ago = back * PERIODS + (PERIODS - 1 - i)
    const from = range === '12w' ? addDays(weekStart, -7 * ago) : monthStart(today, ago)
    const to = range === '12w' ? addDays(from, 6) : addDays(monthStart(today, ago - 1), -1)
    return { from, to, ...totalsOfDays(inSpan(days, from, to)) }
  })
}

export const totals = (days: readonly Day[], today: string, range: Range): Totals => sum(periods(days, today, range))
export const totalsBefore = (days: readonly Day[], today: string, range: Range): Totals => sum(periods(days, today, range, 1))

/** One column per week that the range touches: 12 for weeks, about 52 for months. */
export function heatmap(days: readonly Day[], today: string, from: string): HeatColumn[] {
  const counts = new Map(days.map((day) => [day.date, day.workouts.length]))
  const columns: HeatColumn[] = []
  for (let start = weekStartOf(from); start <= today; start = addDays(start, 7)) {
    const cells = Array.from({ length: 7 }, (_, d): HeatCell => {
      const date = addDays(start, d)
      if (date < from) return { date, count: 0, state: 'before' }
      if (date > today) return { date, count: 0, state: 'future' }
      return { date, count: counts.get(date) ?? 0, state: 'day' }
    })
    columns.push({ from: start, cells, goalMet: cells.reduce((n, c) => n + c.count, 0) >= WEEKLY_GOAL })
  }
  return columns
}

/** Sets per muscle group in the span, most first. */
export function muscleSets(days: readonly Day[], from: string, to: string): RangeData['muscles'] {
  const workouts = inSpan(days, from, to).flatMap((day) => day.workouts)
  return MUSCLES.map((muscle) => ({ muscle, sets: workouts.reduce((n, w) => n + (w.muscles[muscle] ?? 0), 0) })).sort((a, b) => b.sets - a.sets)
}

export function recordsIn(today: string, from: string, to: string): DashboardRecord[] {
  const weekStart = weekStartOf(today)
  return RECORDS.map(({ key, exercise, type, value, reps, w, d }) => ({ key, exercise, type, value, reps, date: addDays(weekStart, -7 * w + d) }))
    .filter((r) => r.date >= from && r.date <= to)
    .sort((a, b) => b.date.localeCompare(a.date))
}

const doubleDaysIn = (days: readonly Day[], from: string, to: string): number => inSpan(days, from, to).filter((day) => day.workouts.length >= 2).length

export function rangeData(days: readonly Day[], today: string, range: Range): RangeData {
  const list = periods(days, today, range)
  const from = list[0]!.from
  const columns = heatmap(days, today, from)
  const inRange = inSpan(days, from, today)
  return {
    range,
    from,
    today,
    periods: list,
    totals: sum(list),
    before: totalsBefore(days, today, range),
    columns,
    trainedDays: inRange.filter((day) => day.workouts.length > 0).length,
    totalDays: inRange.length,
    metWeeks: columns.filter((c) => c.goalMet).length,
    doubleDays: doubleDaysIn(days, from, today),
    periodDoubleDays: list.map((p) => doubleDaysIn(days, p.from, p.to)),
    muscles: muscleSets(days, from, today),
    records: recordsIn(today, from, today),
  }
}
