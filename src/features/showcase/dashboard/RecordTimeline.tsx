import { dayMonth } from '../../workouts/week'
import type { DashboardRecord } from './dashboardData'
import { recordText } from './recordText'

const LIST_MAX = 5

const dayNumber = (date: string): number => Date.parse(date) / 86_400_000

interface Props {
  records: readonly DashboardRecord[]
  from: string
  to: string
  /** The selected period: its records stand out. */
  selected: { from: string; to: string }
}

/** Records on a time axis over the range, and the newest ones as text (spec 20 §6.8.2 E). */
export function RecordTimeline({ records, from, to, selected }: Props) {
  const inPeriod = (record: DashboardRecord) => record.date >= selected.from && record.date <= selected.to
  const span = Math.max(1, dayNumber(to) - dayNumber(from))

  return (
    <div className="flex flex-col gap-2">
      {/* The list says the same in words; the side padding keeps the end dots and their rings inside */}
      <div aria-hidden="true" className="px-2.5">
        <div className="relative h-7">
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-primary-20" />
          {records.map((record) => (
            <span
              key={record.key}
              data-dot=""
              // Centred by margins: the entrance scales this element
              className="absolute top-1/2 -mt-1.5 -ml-1.5 size-3"
              style={{ left: `${((dayNumber(record.date) - dayNumber(from)) / span) * 100}%` }}
            >
              <span className="absolute inset-0 rounded-full bg-accent" />
              <span data-ring="" className={`absolute -inset-1 rounded-full border-2 border-primary-text transition-opacity ${inPeriod(record) ? 'opacity-100' : 'opacity-0'}`} />
            </span>
          ))}
        </div>
      </div>
      <ul className="flex flex-col">
        {records.slice(0, LIST_MAX).map((record) => (
          <li key={record.key} className="flex min-h-10 items-center justify-between gap-2 border-t border-line">
            <span data-in={inPeriod(record)} className={`type-body-s tabular min-w-0 py-1 transition-colors ${inPeriod(record) ? 'text-text-hi' : 'text-text-mid'}`}>
              {record.exercise} · {recordText(record)} · <span className="whitespace-nowrap">{dayMonth(record.date)}</span>
            </span>
            <span className="type-label-s shrink-0 rounded-xs border border-text-hi px-1 text-text-hi">PR</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
