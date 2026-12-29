/**
 * Crew rules as pure functions (spec 08 §9.2): no React, so /dev/ui can check them with fake rows.
 * Index 0 of the week arrays below is the current week (array index 1 in SQL), 1 = last week, and so on.
 * Everything here is derived from the RPC rows on every render; nothing is stored, so a deleted
 * workout always restores the previous view (spec 08 §13.1).
 */
import type { Database } from '../../lib/database.types'
import { nameOf } from '../auth/profileCache'
import { formatTotalTime } from '../cardio/format'
import { addDays, dayMonth, shortDate, weekdayName } from '../workouts/week'

export type CrewRow = Database['public']['Functions']['crew_overview']['Returns'][number]

export type CrewTag = 'PR' | 'BACK AT IT' | 'ON FIRE' | 'NEW'

/** What a member shares; one list for the intro card and the Profile hint (spec 08 §4.1.4, §4.4). */
export const SHARED_ITEMS = [
  'Workouts per week and your weekly goal',
  'Sets and kg lifted (lifted weight only)',
  'Cardio: activity, distance and time',
  'Your records (exercise and value; own exercises without their name)',
  'Muscle groups and training days',
] as const

export const NEVER_SHARED = 'Never: body weight, notes, times, workout titles, own exercise names.'

/** A week with no workout counts as empty after this many full weeks (spec 08 §4.1.3). */
const RESTING_DAYS = 21
const NEW_DAYS = 13
const BACK_AT_IT_DAYS = 14

const count = (row: CrewRow, week: number): number | null => row.week_counts?.[week] ?? null
const goal = (row: CrewRow, week: number): number | null => row.week_goals?.[week] ?? null

/** The name shown in Crew: the display name, or @username when there is none (spec 08 §4.1.1, R08-N3). */
export const displayName = (row: Pick<CrewRow, 'username' | 'display_name'>): string => row.display_name?.trim() || `@${row.username}`

/** Your own row says whether you share; for others it is null when you do not. */
export function viewerShares(rows: readonly CrewRow[]): boolean {
  return rows.find((r) => r.is_me)?.shares === true
}

/** Workouts of this week that only exist in the outbox (dates), used for your own row. */
export function withOwnPending(rows: readonly CrewRow[], pendingDates: readonly string[], pendingCardioSec = 0): CrewRow[] {
  if (pendingDates.length === 0) return [...rows]
  const newest = [...pendingDates].sort().at(-1) ?? null
  return rows.map((row) => {
    if (!row.is_me || !row.week_counts) return row
    const counts = [...row.week_counts]
    counts[0] = (counts[0] ?? 0) + pendingDates.length
    const cardio = row.week_cardio_sec ? [...row.week_cardio_sec] : row.week_cardio_sec
    if (cardio && pendingCardioSec > 0) cardio[0] = (cardio[0] ?? 0) + pendingCardioSec
    const last = row.last_workout_date && newest && row.last_workout_date > newest ? row.last_workout_date : newest
    return { ...row, week_counts: counts, week_cardio_sec: cardio, last_workout_date: last }
  })
}

export const thisWeekCount = (row: CrewRow): number => count(row, 0) ?? 0

export const goalMet = (row: CrewRow): boolean => {
  const g = goal(row, 0)
  return g !== null && thisWeekCount(row) >= g
}

export const isNew = (row: CrewRow, today: string): boolean => row.joined_on >= addDays(today, -NEW_DAYS)

/** Sharing, not new, and no workout this week or in the 3 full weeks before (you included). */
export function isResting(row: CrewRow, today: string, weekStart: string): boolean {
  if (row.shares !== true || isNew(row, today)) return false
  return row.last_workout_date === null || row.last_workout_date < addDays(weekStart, -RESTING_DAYS)
}

/** At most one tag per row, first match wins (spec 08 Q7). */
export function tagFor(row: CrewRow, today: string, weekStart: string): CrewTag | null {
  if ((row.week_prs ?? 0) >= 1) return 'PR'
  if (thisWeekCount(row) >= 1 && row.prev_workout_date !== null && row.prev_workout_date < addDays(weekStart, -BACK_AT_IT_DAYS)) return 'BACK AT IT'
  const lastThreeMet = [1, 2, 3].every((i) => {
    const g = goal(row, i)
    const c = count(row, i)
    return g !== null && c !== null && c >= g
  })
  if (lastThreeMet) return 'ON FIRE'
  if (isNew(row, today)) return 'NEW'
  return null
}

// Sorts by the plain name: the '@' must not move unnamed members to the top
const byName = (a: CrewRow, b: CrewRow): number => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' })

export interface SortedCrew {
  /** Sharing, not resting: latest workout first (no pinning, you are sorted like everyone else). */
  active: CrewRow[]
  /** Taking a break, alphabetical. */
  resting: CrewRow[]
  /** Members who do not share, alphabetical. */
  hidden: CrewRow[]
}

/** Deterministic: the same rows always give the same order, so a delete restores the old order. */
export function sortMembers(rows: readonly CrewRow[], today: string, weekStart: string): SortedCrew {
  const active: CrewRow[] = []
  const resting: CrewRow[] = []
  const hidden: CrewRow[] = []
  for (const row of rows) {
    if (row.shares !== true) hidden.push(row)
    else if (isResting(row, today, weekStart)) resting.push(row)
    else active.push(row)
  }
  active.sort((a, b) => {
    if (a.last_workout_date !== b.last_workout_date) {
      if (a.last_workout_date === null) return 1
      if (b.last_workout_date === null) return -1
      return a.last_workout_date < b.last_workout_date ? 1 : -1
    }
    return byName(a, b)
  })
  return { active, resting: resting.sort(byName), hidden: hidden.sort(byName) }
}

/** Names-only view of a non-sharing viewer: everyone alphabetical (recency would leak, spec 08 N2). */
export const sortNamesOnly = (rows: readonly CrewRow[]): CrewRow[] => [...rows].sort(byName)

export interface CrewTotals {
  workouts: number
  sets: number
  liftedKg: number
  goalsMet: number
  lastWeekWorkouts: number
  lastWeekGoalsMet: number
  /** Cardio seconds of sharing members, this week and last week (spec 12 §6.6). */
  cardioSec: number
  lastWeekCardioSec: number
}

/** Over sharing members only (private ones never, so totals cannot reveal their numbers). */
export function crewTotals(rows: readonly CrewRow[]): CrewTotals {
  const totals: CrewTotals = { workouts: 0, sets: 0, liftedKg: 0, goalsMet: 0, lastWeekWorkouts: 0, lastWeekGoalsMet: 0, cardioSec: 0, lastWeekCardioSec: 0 }
  for (const row of rows) {
    if (row.shares !== true) continue
    totals.workouts += thisWeekCount(row)
    totals.sets += row.week_sets ?? 0
    totals.liftedKg += row.week_lifted_kg ?? 0
    totals.cardioSec += row.week_cardio_sec?.[0] ?? 0
    totals.lastWeekCardioSec += row.week_cardio_sec?.[1] ?? 0
    if (goalMet(row)) totals.goalsMet += 1
    totals.lastWeekWorkouts += count(row, 1) ?? 0
    const g = goal(row, 1)
    if (g !== null && (count(row, 1) ?? 0) >= g) totals.lastWeekGoalsMet += 1
  }
  return totals
}

/** The CARDIO tile shows only when someone logged cardio this week or last week (spec 08 §4.0 block rule). */
export const showCardioTile = (totals: Pick<CrewTotals, 'cardioSec' | 'lastWeekCardioSec'>): boolean => totals.cardioSec > 0 || totals.lastWeekCardioSec > 0

/** Recap suffix: " · 4:00 h cardio" (under 60 min " · 45 min cardio"). */
export const cardioRecap = (sec: number): string => (sec > 0 ? ` · ${formatTotalTime(sec, true)} cardio` : '')

/** At least two sharing members with a goal, and all of them met it (the gold crew moment). */
export function everyoneMet(rows: readonly CrewRow[]): boolean {
  const withGoal = rows.filter((r) => r.shares === true && goal(r, 0) !== null)
  return withGoal.length >= 2 && withGoal.every(goalMet)
}

/** Weeks 1..4 back that had a goal (after joining) and were met. Shown only when at least 1. */
export function metInLastFour(row: CrewRow): number {
  let met = 0
  for (let i = 1; i <= 4; i++) {
    const g = goal(row, i)
    const c = count(row, i)
    if (g !== null && c !== null && c >= g) met += 1
  }
  return met
}

/** Weeks 1..4 back that had a goal after joining (the "x of the last 4" denominator). */
export function goalWeeksInLastFour(row: CrewRow): number {
  let weeks = 0
  for (let i = 1; i <= 4; i++) if (goal(row, i) !== null && count(row, i) !== null) weeks += 1
  return weeks
}

export interface Subline {
  /** "Trained today" etc.; null = never trained, the UI shows the dash (spec 08 §4.0). */
  trained: { text: string; spoken: string } | null
  goalMet: boolean
}

const FULL_WEEKDAYS: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }

export function subline(row: CrewRow, today: string): Subline {
  const last = row.last_workout_date
  const met = goalMet(row)
  if (!last) return { trained: null, goalMet: met }
  if (last === today) return { trained: { text: 'Trained today', spoken: 'trained today' }, goalMet: met }
  if (last === addDays(today, -1)) return { trained: { text: 'Trained yesterday', spoken: 'trained yesterday' }, goalMet: met }
  if (last >= addDays(today, -6)) {
    const day = weekdayName(last)
    return { trained: { text: `Trained ${day}`, spoken: `trained ${FULL_WEEKDAYS[day] ?? day}` }, goalMet: met }
  }
  // "Tue 8 Dec" -> "8 Dec"
  const text = `Trained ${shortDate(last).slice(4)}`
  // Spoken form uses the full month so VoiceOver does not spell out "dec" (R08-N4)
  const spokenDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${last}T00:00:00Z`))
  return { trained: { text, spoken: `trained ${spokenDate}` }, goalMet: met }
}

/** What a row says about its member, without what pressing it does. */
export function rowSummary(row: CrewRow, today: string, tag: CrewTag | null, showCounts: boolean): string {
  const name = row.is_me ? 'You' : displayName(row)
  const sub = subline(row, today)
  const n = thisWeekCount(row)
  const g = goal(row, 0)
  const parts: string[] = []
  if (showCounts) {
    if (g !== null) parts.push(`${n} of ${g} workouts this week`)
    else if (n > 0) parts.push(`${n} ${n === 1 ? 'workout' : 'workouts'} this week`)
    else parts.push('no workouts this week')
    if (sub.goalMet) parts.push('goal met')
  }
  if (sub.trained) parts.push(sub.trained.spoken)
  if (showCounts && tag === 'PR') parts.push('new record this week')
  return `${name}, ${parts.join(', ')}`
}

/** Spoken name of a row (spec 08 §4.1.1 aria-label). */
export function rowAriaLabel(row: CrewRow, today: string, tag: CrewTag | null, showCounts: boolean): string {
  const label = rowSummary(row, today, tag, showCounts)
  return row.is_me ? `${label}. Open what your crew sees` : `${label}. Open`
}

/** "14–20 DEC", or "29 DEC – 4 JAN" across a month change (spec 08 §4.1 header). */
export function weekRangeLabel(weekStart: string): string {
  const end = addDays(weekStart, 6)
  const start = dayMonth(weekStart)
  const stop = dayMonth(end)
  const sameMonth = weekStart.slice(5, 7) === end.slice(5, 7)
  return (sameMonth ? `${Number(weekStart.slice(8, 10))}–${stop}` : `${start} – ${stop}`).toUpperCase()
}
