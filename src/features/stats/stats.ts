/**
 * Dashboard numbers (spec 07 §9.8). Pure: dates are 'YYYY-MM-DD' strings, no storage, no network.
 * Weeks run Monday to Sunday.
 */
import type { CardioSummary } from '../../lib/database.types'
import { goalFor, goalMet, type GoalRow } from '../goals/goal'
import { toMetric } from '../cardio/metric'
import type { CardioMetric } from '../exercises/types'
import { addDays, weekStartOf } from '../workouts/week'

export interface DayRow {
  workout_date: string
  workout_count: number
  set_count: number
  volume_kg: number
  /** Seconds of cardio that day; missing in caches from before cardio. */
  cardio_sec?: number
}
export interface MuscleSetRow {
  workout_date: string
  muscle_group: string | null
  set_count: number
}
export interface RecordRow {
  exercise_id: string
  workout_id: string
  workout_date: string
  pr_type: string
  value: number
  reps: number | null
  previous: number | null
}

export const WEEKS_SHOWN = 12

export interface WeekSlot {
  weekStart: string
  count: number
  goal: number | null
  met: boolean
  /** Before the account's first week: no bar, no tick. */
  empty: boolean
}

/** 12 slots, oldest first, the last one is the current week. */
export function weeklyCounts(days: readonly DayRow[], goals: readonly GoalRow[], currentWeek: string, createdAt: string | null, n = WEEKS_SHOWN): WeekSlot[] {
  const perWeek = new Map<string, number>()
  for (const d of days) perWeek.set(weekStartOf(d.workout_date), (perWeek.get(weekStartOf(d.workout_date)) ?? 0) + d.workout_count)
  // Without a creation date the first week with data (or the current one) is the start
  const firstWeek = createdAt ? weekStartOf(createdAt.slice(0, 10)) : ([...perWeek.keys()].sort()[0] ?? currentWeek)
  const slots: WeekSlot[] = []
  for (let i = n - 1; i >= 0; i--) {
    const weekStart = addDays(currentWeek, -7 * i)
    const count = perWeek.get(weekStart) ?? 0
    const goal = goalFor(goals, weekStart)
    // Training before the account date still counts as a real week
    slots.push({ weekStart, count, goal, met: goalMet(count, goal), empty: weekStart < firstWeek && count === 0 })
  }
  return slots
}

/** Average workouts per shown (non-empty) week, one decimal. */
export function average(slots: readonly WeekSlot[]): number {
  const shown = slots.filter((s) => !s.empty)
  if (shown.length === 0) return 0
  return Math.round((shown.reduce((sum, s) => sum + s.count, 0) / shown.length) * 10) / 10
}

export interface Window {
  workouts: number
  sets: number
  volume: number
  cardioSec: number
}

/** Last 28 days including today vs the 28 days before. */
export function rolling(days: readonly DayRow[], today: string, size = 28): { now: Window; before: Window } {
  const startNow = addDays(today, -(size - 1))
  const startBefore = addDays(today, -(2 * size - 1))
  const now: Window = { workouts: 0, sets: 0, volume: 0, cardioSec: 0 }
  const before: Window = { workouts: 0, sets: 0, volume: 0, cardioSec: 0 }
  for (const d of days) {
    const target = d.workout_date >= startNow && d.workout_date <= today ? now : d.workout_date >= startBefore && d.workout_date < startNow ? before : null
    if (!target) continue
    target.workouts += d.workout_count
    target.sets += d.set_count
    target.volume += Number(d.volume_kg)
    target.cardioSec += d.cardio_sec ?? 0
  }
  return { now, before }
}

export interface MuscleRow {
  key: string
  label: string
  thisWeek: number
  avg4: number
}
export interface MuscleView {
  shown: MuscleRow[]
  untrained: string[]
  /** Same scale for both views (min 10). */
  max: number
}

const half = (n: number): number => Math.round(n * 2) / 2
export const OTHER_KEY = '__other'

/** Sets per week by muscle group: this week and the average of the 4 weeks before it. */
export function muscleRows(sets: readonly MuscleSetRow[], groups: readonly { key: string; label: string; sortOrder: number }[], currentWeek: string): MuscleView {
  const avgStart = addDays(currentWeek, -28)
  const total = new Map<string, { week: number; avg: number; any: boolean }>()
  for (const s of sets) {
    if (s.muscle_group === 'cardio') continue // cardio is not a muscle group (spec 12 §6.5)
    const key = s.muscle_group ?? OTHER_KEY
    const entry = total.get(key) ?? { week: 0, avg: 0, any: false }
    entry.any = true
    if (s.workout_date >= currentWeek) entry.week += s.set_count
    else if (s.workout_date >= avgStart) entry.avg += s.set_count
    total.set(key, entry)
  }
  const ordered = [...groups].filter((g) => g.key !== 'cardio').sort((a, b) => a.sortOrder - b.sortOrder).map((g) => ({ key: g.key, label: g.label }))
  ordered.push({ key: OTHER_KEY, label: 'Other' })
  const shown: MuscleRow[] = []
  const untrained: string[] = []
  for (const g of ordered) {
    const entry = total.get(g.key)
    if (entry?.any) shown.push({ key: g.key, label: g.label, thisWeek: entry.week, avg4: half(entry.avg / 4) })
    else if (g.key !== OTHER_KEY) untrained.push(g.label)
  }
  const max = Math.max(10, ...shown.flatMap((r) => [r.thisWeek, r.avg4]))
  return { shown, untrained, max }
}

const TYPE_ORDER = ['weight', 'e1rm', 'reps', 'added', 'distance', 'duration']

export interface DashboardRecord {
  exerciseId: string
  workoutId: string
  date: string
  type: string
  value: number
  reps: number | null
  previous: number | null
  isNew: boolean
}

/** Newest 5 records, one per (exercise, workout); the newest is NEW when it is under a week old. */
export function recordRows(records: readonly RecordRow[], today: string, limit = 5): DashboardRecord[] {
  const byKey = new Map<string, RecordRow>()
  for (const r of records) {
    const key = `${r.exercise_id}|${r.workout_id}`
    const held = byKey.get(key)
    if (!held || TYPE_ORDER.indexOf(r.pr_type) < TYPE_ORDER.indexOf(held.pr_type)) byKey.set(key, r)
  }
  const rows = [...byKey.values()].sort((a, b) => b.workout_date.localeCompare(a.workout_date)).slice(0, limit)
  return rows.map((r, i) => ({
    exerciseId: r.exercise_id,
    workoutId: r.workout_id,
    date: r.workout_date,
    type: r.pr_type,
    value: Number(r.value),
    reps: r.reps,
    previous: r.previous === null ? null : Number(r.previous),
    isNew: i === 0 && r.workout_date >= addDays(today, -6),
  }))
}

export interface PendingWorkout {
  date: string
  sets: number
  volume: number
  /** One muscle group key (or null) per logged strength set (cardio entries are not sets). */
  groupPerSet: readonly (string | null)[]
  /** Seconds of cardio in the workout. */
  cardioSec?: number
}

/** Merges not-yet-uploaded workouts into the day rows so a just-saved offline workout shows at once. */
export function mergePending(days: readonly DayRow[], muscleSets: readonly MuscleSetRow[], pending: readonly PendingWorkout[]): { days: DayRow[]; muscleSets: MuscleSetRow[] } {
  const nextDays = days.map((d) => ({ ...d }))
  const nextSets = muscleSets.map((s) => ({ ...s }))
  for (const item of pending) {
    const day = nextDays.find((d) => d.workout_date === item.date)
    if (day) {
      day.workout_count += 1
      day.set_count += item.sets
      day.volume_kg = Number(day.volume_kg) + item.volume
      day.cardio_sec = (day.cardio_sec ?? 0) + (item.cardioSec ?? 0)
    } else nextDays.push({ workout_date: item.date, workout_count: 1, set_count: item.sets, volume_kg: item.volume, cardio_sec: item.cardioSec ?? 0 })
    for (const group of item.groupPerSet) {
      const row = nextSets.find((s) => s.workout_date === item.date && s.muscle_group === group)
      if (row) row.set_count += 1
      else nextSets.push({ workout_date: item.date, muscle_group: group, set_count: 1 })
    }
  }
  return { days: nextDays, muscleSets: nextSets }
}

// ---------- F · CARDIO (spec 12 §6.5) ----------

/** A saved or pending workout's cardio activities, by date. */
export interface CardioWorkout {
  date: string
  cardio: readonly CardioSummary[]
}

export interface CardioActivityRow {
  key: string
  name: string
  metric: CardioMetric
  /** Workouts that contained the activity. */
  sessions: number
  /** Summed metres; null when no entry had a distance. */
  distanceM: number | null
  durationSec: number
}

/** Activities of the last 28 days by time, most first. Distances are never summed across activities. */
export function cardioActivityRows(workouts: readonly CardioWorkout[], today: string): CardioActivityRow[] {
  const start = addDays(today, -27)
  const byKey = new Map<string, CardioActivityRow>()
  for (const w of workouts) {
    if (w.date < start || w.date > today) continue
    for (const c of w.cardio) {
      const row = byKey.get(c.exercise_id) ?? { key: c.exercise_id, name: c.name, metric: toMetric(c.metric), sessions: 0, distanceM: null, durationSec: 0 }
      row.sessions += 1
      row.durationSec += c.duration_sec
      if (c.distance_m) row.distanceM = (row.distanceM ?? 0) + c.distance_m
      byKey.set(c.exercise_id, row)
    }
  }
  return [...byKey.values()].sort((a, b) => b.durationSec - a.durationSec || a.name.localeCompare(b.name))
}
