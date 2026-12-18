/**
 * Weekly goal rules (spec 07 §9.1, §9.6). Pure functions only: no storage, no network, so the
 * celebration rule can be stepped through in /dev/ui.
 */
import { addDays } from '../workouts/week'

/** One history row: the goal that holds from `weekStart` on (null = no goal from then on). */
export interface GoalRow {
  weekStart: string
  target: number | null
}

export const GOAL_MIN = 1
export const GOAL_MAX = 7
export const GOAL_DEFAULT = 3

/** Goal of a week = the row with the latest week_start <= week (the carry-over, spec 07 Q1). */
export function goalFor(rows: readonly GoalRow[], weekStart: string): number | null {
  let best: GoalRow | null = null
  for (const row of rows) {
    if (row.weekStart <= weekStart && (best === null || row.weekStart > best.weekStart)) best = row
  }
  return best ? best.target : null
}

export interface GoalChange {
  kind: 'set' | 'changed' | 'removed'
  from: number | null
  to: number | null
}

/** A row exists exactly when the goal changed in that week (net), so the marker comes from the table alone. */
export function goalChange(rows: readonly GoalRow[], weekStart: string): GoalChange | null {
  const row = rows.find((r) => r.weekStart === weekStart)
  if (!row) return null
  const from = goalFor(rows, addDays(weekStart, -7))
  const to = row.target
  if (to === null) return { kind: 'removed', from, to }
  return { kind: from === null ? 'set' : 'changed', from, to }
}

/** Note under the ring in the week of the change (spec 07 §4.1). */
export function ringNote(change: GoalChange | null): string | null {
  if (!change) return null
  if (change.kind === 'set') return 'Goal set this week.'
  if (change.kind === 'removed') return `Goal removed this week · was ${change.from}`
  return `Goal changed this week · was ${change.from}`
}

/** Line for a past week (RECENT headers, calendar week detail). */
export function pastWeekNote(change: GoalChange | null): string | null {
  if (!change) return null
  if (change.kind === 'set') return `Goal set to ${change.to}`
  if (change.kind === 'removed') return `Goal removed (was ${change.from})`
  return `Goal changed to ${change.to} (was ${change.from})`
}

/** Caption under the ring: no countdowns, no pressure (spec 07 §4.1). */
export function goalCaption(count: number, goal: number): string {
  if (count >= goal) {
    const extra = count - goal
    return extra > 0 ? `Goal reached · ${extra} extra.` : 'Goal reached.'
  }
  const remaining = goal - count
  if (count === 0) return `${goal} ${goal === 1 ? 'workout' : 'workouts'} to go.`
  return remaining === 1 ? '1 more to reach your goal.' : `${remaining} more to reach your goal.`
}

/** True when a week's count meets that week's goal (no goal = nothing to meet). */
export const goalMet = (count: number, goal: number | null): boolean => goal !== null && count >= goal

/** What was last celebrated on this device: the week and the goal value it was celebrated at. */
export interface CelebratedFlag {
  weekStart: string
  target: number
}

export interface ResetInput {
  currentWeek: string
  goal: number | null
  /** Saved + pending workouts of the current week. */
  count: number
  /** True only once the count is final (list loaded from the network + outbox), never while loading. */
  countSettled: boolean
  flag: CelebratedFlag | null
}

/**
 * Spec 07 §9.6 reset: this week's celebration is forgotten when the goal is removed, or when
 * workouts were deleted so the settled count fell below the celebrated target. Only lowering the
 * goal (count still at or above the target) keeps the flag, so no second celebration.
 */
export function shouldResetCelebration({ currentWeek, goal, count, countSettled, flag }: ResetInput): boolean {
  if (flag === null || flag.weekStart !== currentWeek) return false
  if (goal === null) return true
  return countSettled && count < flag.target
}

export interface CelebrationInput {
  /** True only when Today was reached by the summary's SAVE (spec 07 §9.6 point 1). */
  workoutSaved: boolean
  /** Monday of the saved workout's week. */
  workoutWeek: string
  currentWeek: string
  /** Saved + pending workouts of the current week, after the save. */
  count: number
  goal: number | null
  flag: CelebratedFlag | null
}

/**
 * The exact rule of spec 07 §9.6: celebrate only for a saved workout of the current week that
 * leaves the count at or above the goal, and only if this week was not celebrated at this goal
 * or a higher one. A goal edit alone never celebrates.
 */
export function shouldCelebrate(input: CelebrationInput): boolean {
  const { workoutSaved, workoutWeek, currentWeek, count, goal, flag } = input
  if (!workoutSaved || workoutWeek !== currentWeek) return false
  if (goal === null || count < goal) return false
  return flag === null || flag.weekStart !== currentWeek || goal > flag.target
}
