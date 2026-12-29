/**
 * Made-up data of the showcase stages (spec 20 §9). Nothing outside this folder imports it.
 * Dates count back from the visitor's today, so nothing ever looks old. Metric units only.
 */
import type { CrewRow } from '../crew/crew'
import type { ProgressRow } from '../progress/chartData'
import { addDays, weekStartOf } from '../workouts/week.ts'

/** A person on this page is never a real member: usernames cannot contain a hyphen (D4). */
export const HERO_SEEDS = ['show-hero-1', 'show-hero-2', 'show-hero-3', 'show-hero-4', 'show-hero-5'] as const

/** Log a set (M2): set 1 is already logged; anything heavier than the best is a record. */
export const HOLD_STAGE = {
  exercise: 'Bench press',
  lastTime: { weightKg: 80, reps: 8 },
  best: { weightKg: 85, reps: 8 },
  sets: 4,
  loggedSets: [{ weightKg: 80, reps: 8 }],
  next: { weightKg: 82.5, reps: 8 },
}

/** Hit your goal (M3): one workout short of the weekly goal. */
export const GOAL_STAGE = { count: 2, goal: 3 }

interface Member {
  seed: string
  name: string
  /** Workouts per week, this week first. */
  counts: number[]
  goal: number
  sets: number
  liftedKg: number
  cardioMin: number
  /** New records this week. */
  prs?: number
  /** Days ago of the newest workout; kept inside the current week. */
  lastAgo: number
  /** Days before this week of the workout before that. */
  prevBeforeWeek: number
  joinedDaysAgo: number
}

const MEMBERS: readonly Member[] = [
  { seed: 'show-ada', name: 'Ada', prs: 1, counts: [3, 2, 3, 4], goal: 3, sets: 46, liftedKg: 2460, cardioMin: 42, lastAgo: 0, prevBeforeWeek: 2, joinedDaysAgo: 300 },
  { seed: 'show-bo', name: 'Bo', counts: [1, 0, 0, 0], goal: 3, sets: 14, liftedKg: 1120, cardioMin: 0, lastAgo: 0, prevBeforeWeek: 5, joinedDaysAgo: 210 },
  { seed: 'show-cy', name: 'Cy', counts: [2, 3, 2, 4], goal: 4, sets: 31, liftedKg: 1980, cardioMin: 35, lastAgo: 1, prevBeforeWeek: 1, joinedDaysAgo: 250 },
  { seed: 'show-dot', name: 'Dot', counts: [2, 2, 1, 2], goal: 2, sets: 22, liftedKg: 640, cardioMin: 65, lastAgo: 2, prevBeforeWeek: 2, joinedDaysAgo: 180 },
  { seed: 'show-eli', name: 'Eli', counts: [1, 0, 0, 0], goal: 3, sets: 9, liftedKg: 640, cardioMin: 0, lastAgo: 3, prevBeforeWeek: 3, joinedDaysAgo: 6 },
]

// Only short tags (PR, NEW): a longer one leaves no room for the name at 320 px
/** Crew rows (M4) in the shape of the crew_overview function, so an app type change breaks the build here. */
export function crewRows(today: string): CrewRow[] {
  const weekStart = weekStartOf(today)
  return MEMBERS.map((m) => {
    const ago = addDays(today, -m.lastAgo)
    const last = ago < weekStart ? weekStart : ago
    // At most one workout a day, and none after the last one: early in the week the counts are smaller
    let daysToLast = 1
    while (addDays(weekStart, daysToLast - 1) < last) daysToLast++
    return {
      user_id: m.seed,
      username: m.seed,
      display_name: m.name,
      joined_on: addDays(today, -m.joinedDaysAgo),
      is_me: false,
      shares: true,
      week_counts: m.counts.map((n, week) => (week === 0 ? Math.min(n, daysToLast) : n)),
      week_goals: m.counts.map(() => m.goal),
      week_sets: m.sets,
      week_lifted_kg: m.liftedKg,
      week_prs: m.prs ?? 0,
      last_workout_date: last,
      prev_workout_date: addDays(weekStart, -m.prevBeforeWeek),
      week_cardio_sec: [m.cardioMin * 60, 0, 0, 0],
    }
  })
}

const EMPTY_PROGRESS: Omit<ProgressRow, 'workout_id' | 'workout_date' | 'set_count' | 'volume_kg'> = {
  top_weight_kg: null,
  top_weight_reps: null,
  best_e1rm_kg: null,
  max_reps: null,
  max_added_kg: null,
  max_added_reps: null,
  max_duration_sec: null,
  pr_weight: false,
  pr_e1rm: false,
  pr_reps: false,
  pr_added: false,
  pr_duration: false,
  max_distance_m: null,
  best_sec_per_km: null,
  pr_distance: false,
}

/**
 * Top weight per week, oldest first; the last one (last week) is the record of the dashboard persona (D10).
 * Only the records are shared with the dashboard: its other weeks are generated and do not mirror these sessions.
 */
const SQUAT_KG = [95, 97.5, 100, 100, 105, 107.5, 105, 110, 112.5, 115, 117.5, 120]
const SQUAT_REPS = 5

/** Distance per week in metres and time in seconds, oldest first; the longest run (15.2 km) is 6 weeks back. */
const RUNS: readonly [number, number][] = [
  [6000, 2040],
  [7500, 2550],
  [8000, 2680],
  [6500, 2150],
  [9000, 2980],
  [10000, 3300],
  [15200, 5180],
  [8000, 2600],
  [10500, 3420],
  [7000, 2230],
  [12000, 3900],
  [9500, 3050],
]

/** Date of week `i` of 12 (0 = oldest, 11 = last week), on the given weekday (0 = Monday). */
const weeklyDate = (today: string, i: number, weekday: number): string => addDays(weekStartOf(today), -7 * (12 - i) + weekday)

/** Squat history (M5): only the standing record is marked, so exactly one point is gold. */
export function squatRows(today: string): ProgressRow[] {
  return SQUAT_KG.map((kg, i) => {
    const record = i === SQUAT_KG.length - 1
    return {
      ...EMPTY_PROGRESS,
      workout_id: `show-squat-${i}`,
      workout_date: weeklyDate(today, i, 0),
      set_count: 4,
      volume_kg: kg * SQUAT_REPS * 4,
      top_weight_kg: kg,
      top_weight_reps: SQUAT_REPS,
      // Epley, rounded to half a kilo like the app shows it
      best_e1rm_kg: Math.round(kg * (1 + SQUAT_REPS / 30) * 2) / 2,
      max_reps: SQUAT_REPS,
      pr_weight: record,
      pr_e1rm: record,
    }
  })
}

/** Running history (M5): the longest distance is the record. */
export function runningRows(today: string): ProgressRow[] {
  const longest = Math.max(...RUNS.map(([metres]) => metres))
  return RUNS.map(([metres, seconds], i) => ({
    ...EMPTY_PROGRESS,
    workout_id: `show-run-${i}`,
    workout_date: weeklyDate(today, i, 5),
    set_count: 1,
    volume_kg: 0,
    max_distance_m: metres,
    max_duration_sec: seconds,
    best_sec_per_km: Math.round(seconds / (metres / 1000)),
    pr_distance: metres === longest,
  }))
}
