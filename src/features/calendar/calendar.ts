/**
 * Training calendar helpers (spec 07 §9.9). Pure: dates are 'YYYY-MM-DD' strings, months 'YYYY-MM'.
 * Weeks run Monday to Sunday (spec 06 §10.6).
 */
import { goalChange, goalFor, goalMet, type GoalChange, type GoalRow } from '../goals/goal'
import { addDays, weekStartOf } from '../workouts/week'

export const monthOf = (date: string): string => date.slice(0, 7)

export function addMonths(month: string, delta: number): string {
  const total = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** Valid 'YYYY-MM' (the ?m= query); anything else is null. */
export const parseMonth = (text: string | null): string | null => (text && /^\d{4}-(0[1-9]|1[0-2])$/.test(text) ? text : null)

export interface GridDay {
  date: string
  inMonth: boolean
}
export interface GridRow {
  weekStart: string
  days: GridDay[]
}
export interface MonthGrid {
  rows: GridRow[]
  /** Monday of the first row, Sunday of the last: the range to load. */
  gridStart: string
  gridEnd: string
}

/** Week rows (Monday first) that touch the month; 4 to 6 rows. */
export function monthGrid(month: string): MonthGrid {
  const first = `${month}-01`
  const last = addDays(`${addMonths(month, 1)}-01`, -1)
  const gridStart = weekStartOf(first)
  const gridEnd = addDays(weekStartOf(last), 6)
  const rows: GridRow[] = []
  for (let start = gridStart; start <= gridEnd; start = addDays(start, 7)) {
    rows.push({ weekStart: start, days: Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), inMonth: monthOf(addDays(start, i)) === month })) })
  }
  return { rows, gridStart, gridEnd }
}

export interface DayState {
  count: number
  isToday: boolean
  isFuture: boolean
}

/** Workouts per date from saved rows and pending outbox items (both count as trained). */
export function dayCounts(savedDates: readonly string[], pendingDates: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const date of [...savedDates, ...pendingDates]) counts.set(date, (counts.get(date) ?? 0) + 1)
  return counts
}

export const dayState = (date: string, counts: ReadonlyMap<string, number>, today: string): DayState => ({
  count: counts.get(date) ?? 0,
  isToday: date === today,
  isFuture: date > today,
})

export interface WeekState {
  weekStart: string
  count: number
  goal: number | null
  met: boolean
  change: GoalChange | null
}

/** Count, goal and "goal changed" marker of one week. */
export function weekState(weekStart: string, counts: ReadonlyMap<string, number>, goals: readonly GoalRow[]): WeekState {
  let count = 0
  for (let i = 0; i < 7; i++) count += counts.get(addDays(weekStart, i)) ?? 0
  const goal = goalFor(goals, weekStart)
  return { weekStart, count, goal, met: goalMet(count, goal), change: goalChange(goals, weekStart) }
}

/** "14–20 Dec" or "29 Dec – 4 Jan" for a week. */
export function weekRange(weekStart: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const end = addDays(weekStart, 6)
  const [d1, m1] = [Number(weekStart.slice(8, 10)), Number(weekStart.slice(5, 7)) - 1]
  const [d2, m2] = [Number(end.slice(8, 10)), Number(end.slice(5, 7)) - 1]
  return m1 === m2 ? `${d1}–${d2} ${months[m2]}` : `${d1} ${months[m1]} – ${d2} ${months[m2]}`
}

const MONTH_NAMES = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']

/** "DECEMBER 2026". */
export const monthTitle = (month: string): string => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`
