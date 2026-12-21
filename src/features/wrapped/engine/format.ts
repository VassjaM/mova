import { formatNumber } from '../../../lib/format'
import type { StatFormat } from './stats'

/** Thin space grouping from 10 000, like every kg number in MOVA (spec 06 §9.4). */
export function groupThousands(value: number): string {
  const rounded = Math.round(value)
  const text = String(rounded)
  return rounded >= 10_000 ? text.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : text
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

/** "42 s", "42 min", "1 h 12 min", "2 h". */
export function formatDuration(totalSec: number): string {
  if (totalSec < 60) return `${totalSec} s`
  const minutes = Math.round(totalSec / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

/** 'YYYY-MM-DD' as "12 Jan". */
export function formatShortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`
}

/** Display text of a stat value in its registry format; null when the format cannot be printed. */
export function formatStat(format: StatFormat, value: unknown): string | null {
  if (value === null || value === undefined) return null
  switch (format) {
    case 'int':
      return typeof value === 'number' ? groupThousands(value) : null
    case 'kg':
      return typeof value === 'number' ? formatNumber(value) : null
    case 'duration':
      return typeof value === 'number' ? formatDuration(value) : null
    case 'month':
      return typeof value === 'number' ? (MONTH_NAMES[value - 1] ?? null) : null
    case 'weekday':
      return typeof value === 'number' ? (WEEKDAY_NAMES[value - 1] ?? null) : null
    case 'date':
      return typeof value === 'string' ? formatShortDate(value) : null
    case 'text':
      return typeof value === 'string' ? value : null
    default:
      return null
  }
}

/** "1 workout" / "87 workouts" */
export function plural(count: number, one: string, many: string): string {
  return `${groupThousands(count)} ${count === 1 ? one : many}`
}
