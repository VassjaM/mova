/** Words for the dashboard's periods and values (spec 20 §6.8). */
import { dayMonth } from '../../workouts/week'
import { formatVolume } from '../../workouts/summary'
import type { Period, RangeData } from './dashboardData'

const monthName = (date: string, style: 'long' | 'short'): string =>
  new Intl.DateTimeFormat('en-GB', { month: style, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

const isCurrent = (data: RangeData, period: Period): boolean => period.from <= data.today && data.today <= period.to

export const unitOf = (data: RangeData): 'week' | 'month' => (data.range === '12w' ? 'week' : 'month')

/** Readout and axis: "This week", "Week of 14 Dec", "November 2026". */
export function periodTitle(data: RangeData, period: Period): string {
  if (isCurrent(data, period)) return `This ${unitOf(data)}`
  return data.range === '12w' ? `Week of ${dayMonth(period.from)}` : `${monthName(period.from, 'long')} ${period.from.slice(0, 4)}`
}

/** Narrow table column: "14 Dec", "Nov 2026". */
export const periodShort = (data: RangeData, period: Period): string =>
  data.range === '12w' ? dayMonth(period.from) : `${monthName(period.from, 'short')} ${period.from.slice(0, 4)}`

/** Start of the axis: "28 Sep" or "Jan". */
export const axisStart = (data: RangeData): string => (data.range === '12w' ? dayMonth(data.from) : monthName(data.from, 'short'))

const workoutsText = (n: number): string => `${n} workout${n === 1 ? '' : 's'}`

export function periodValue(data: RangeData, period: Period): string {
  if (period.workouts === 0 && isCurrent(data, period)) return 'no workout yet'
  return `${workoutsText(period.workouts)} · ${formatVolume(period.volumeKg)} kg`
}

/** For screen readers: "Week of 14 December: 4 workouts, 15 100 kilograms". */
export function periodSpoken(data: RangeData, period: Period): string {
  const title = data.range === '12w' ? `Week of ${Number(period.from.slice(8, 10))} ${monthName(period.from, 'long')}` : `${monthName(period.from, 'long')} ${period.from.slice(0, 4)}`
  return `${title}: ${workoutsText(period.workouts)}, ${formatVolume(period.volumeKg)} kilograms`
}

/** Said after a range switch. */
export function rangeSpoken(data: RangeData): string {
  const { workouts, volumeKg, seconds, cardioM } = data.totals
  const range = data.range === '12w' ? '12 weeks' : '12 months'
  return `${range}: ${workoutsText(workouts)}, ${formatVolume(volumeKg)} kilograms, ${Math.round(seconds / 3600)} hours, ${Math.round(cardioM / 1000)} kilometres of cardio.`
}

export const summaryLine = (data: RangeData): string =>
  `Trained on ${data.trainedDays} of ${data.totalDays} days · goal met in ${data.metWeeks} of ${data.columns.length} weeks · 2 or more workouts on ${data.doubleDays} ${data.doubleDays === 1 ? 'day' : 'days'}.`
