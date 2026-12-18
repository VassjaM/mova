/**
 * Week model (spec 06 §10.6): weeks run Monday to Sunday in the workout's own time zone.
 * Pure functions only, so the lock rules can be checked by hand in /dev/ui.
 * Dates are 'YYYY-MM-DD' strings; arithmetic goes through UTC so daylight saving never shifts a day.
 */

const DAY_MS = 86_400_000

const toUtc = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const fromUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS)
}

/** Local calendar date of an instant in an IANA time zone. */
export function localDateIn(timeZone: string, instant: Date): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant)
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/** 0 = Monday .. 6 = Sunday. */
function isoWeekday(date: string): number {
  return (new Date(toUtc(date)).getUTCDay() + 6) % 7
}

/** The Monday of the week that contains `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -isoWeekday(date))
}

/** ISO week number and the year it belongs to (the week of the Thursday). */
export function isoWeek(date: string): { week: number; year: number } {
  const thursday = addDays(date, 3 - isoWeekday(date))
  const year = Number(thursday.slice(0, 4))
  const firstThursday = addDays(`${year}-01-04`, 3 - isoWeekday(`${year}-01-04`))
  const week = 1 + Math.round((toUtc(thursday) - toUtc(firstThursday)) / (7 * DAY_MS))
  return { week, year }
}

export interface DatedDraft {
  workoutDate: string | null
  timeZone: string | null
}

export type LockState = 'open' | 'closed' | 'tooLate'

/**
 * open: no sets yet, or still inside the week. closed: the week has ended, the draft may only be
 * saved as it is or discarded. tooLate: the upload window (end of the following Sunday) is over.
 */
export function lockState(draft: DatedDraft, now: Date): LockState {
  if (!draft.workoutDate || !draft.timeZone) return 'open'
  const today = localDateIn(draft.timeZone, now)
  const weekStart = weekStartOf(draft.workoutDate)
  if (today < addDays(weekStart, 7)) return 'open'
  return today < addDays(weekStart, 14) ? 'closed' : 'tooLate'
}

export const isDraftClosed = (draft: DatedDraft, now: Date): boolean => lockState(draft, now) !== 'open'
export const canSaveClosed = (draft: DatedDraft, now: Date): boolean => lockState(draft, now) === 'closed'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const weekdayName = (date: string): string => WEEKDAYS[isoWeekday(date)]

/** "Tue 15 Dec". */
export function shortDate(date: string): string {
  return `${weekdayName(date)} ${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`
}

/** "Today", "Yesterday", else "Tue 15 Dec". */
export function relativeDate(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  return shortDate(date)
}

export const weekLabel = (date: string): string => `Week ${isoWeek(date).week}`

/** "3 Dec". */
export const dayMonth = (date: string): string => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`

/** "Tuesday 3 December 2026" (spoken labels). */
export const longDate = (date: string): string =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

/** "Tue 3 Dec 2026". */
export const shortDateYear = (date: string): string => `${shortDate(date)} ${date.slice(0, 4)}`
