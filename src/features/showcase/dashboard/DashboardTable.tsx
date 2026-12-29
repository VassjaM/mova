import { distanceParts } from '../../cardio/format'
import { dayMonth } from '../../workouts/week'
import { formatVolume } from '../../workouts/summary'
import type { RangeData } from './dashboardData'
import { periodShort, unitOf } from './labels'
import { recordText } from './recordText'

const TABLE = 'type-body-s tabular w-full text-left text-text-mid'
const CAPTION = 'type-label pb-1 text-left text-text-mid'
const HEAD = 'border-b border-line py-1 pr-1 align-bottom font-normal text-text-hi last:pr-0'
const CELL = 'py-1 pr-1 align-top last:pr-0'
const NUMBER = `${CELL} text-right`
const NUMBER_HEAD = `${HEAD} text-right`

/** h:mm, also under one hour: the column header carries the unit. */
const hours = (seconds: number): string => {
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** Every number of the charts as text, for everyone (spec 20 §6.8.2 F). */
export function DashboardTable({ data }: { data: RangeData }) {
  const unit = unitOf(data)
  return (
    <div className="flex flex-col gap-4">
      {/* Six columns do not fit 320 px (or 400 % zoom): this one scrolls, also by keyboard */}
      <div role="region" aria-label={`Table per ${unit}`} tabIndex={0} className="overflow-x-auto">
        <table className={TABLE}>
          <caption className={CAPTION}>Per {unit}</caption>
          <thead>
            <tr>
              <th scope="col" className={HEAD}>{unit === 'week' ? 'Week of' : 'Month'}</th>
              <th scope="col" className={NUMBER_HEAD}>Workouts</th>
              <th scope="col" className={NUMBER_HEAD}>2+ days</th>
              <th scope="col" className={NUMBER_HEAD}>Volume kg</th>
              <th scope="col" className={NUMBER_HEAD}>Time h</th>
              <th scope="col" className={NUMBER_HEAD}>Cardio km</th>
            </tr>
          </thead>
          <tbody>
            {data.periods.map((period, i) => ({ ...period, doubleDays: data.periodDoubleDays[i]! })).reverse().map((period) => (
              <tr key={period.from}>
                <th scope="row" className={`${CELL} font-normal`}>{periodShort(data, period)}</th>
                <td className={NUMBER}>{period.workouts}</td>
                <td className={NUMBER}>{period.doubleDays}</td>
                <td className={NUMBER}>{formatVolume(period.volumeKg)}</td>
                <td className={NUMBER}>{hours(period.seconds)}</td>
                <td className={NUMBER}>{distanceParts(period.cardioM, 'km_pace', 'total').value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <table className={TABLE}>
        <caption className={CAPTION}>Muscle groups</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD}>Group</th>
            <th scope="col" className={NUMBER_HEAD}>Sets</th>
          </tr>
        </thead>
        <tbody>
          {data.muscles.map(({ muscle, sets }) => (
            <tr key={muscle}>
              <th scope="row" className={`${CELL} font-normal`}>{muscle}</th>
              <td className={NUMBER}>{sets}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className={TABLE}>
        <caption className={CAPTION}>Records</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD}>Date</th>
            <th scope="col" className={HEAD}>Exercise</th>
            <th scope="col" className={HEAD}>Record</th>
          </tr>
        </thead>
        <tbody>
          {data.records.map((record) => (
            <tr key={record.key}>
              <td className={CELL}>{dayMonth(record.date)}</td>
              <th scope="row" className={`${CELL} font-normal`}>{record.exercise}</th>
              <td className={CELL}>{recordText(record)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
