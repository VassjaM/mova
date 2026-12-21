import { useMemo, useState } from 'react'
import { ChartReadout } from '../../components/ChartReadout'
import { LineChart } from '../../components/LineChart'
import { SegmentedControl } from '../../components/SegmentedControl'
import { formatClock, formatNumber } from '../../lib/format'
import type { ExerciseKind } from '../exercises/types'
import { formatVolume } from '../workouts/summary'
import { longDate, shortDate } from '../workouts/week'
import {
  inRange,
  METRIC_LABEL,
  metricsFor,
  pointsFor,
  rangeStart,
  recordPointId,
  type ChartPoint,
  type Metric,
  type ProgressRow,
  type Range,
} from './chartData'
import { displayE1rm } from './records'

const RANGES = [
  { value: '3M', label: '3M' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'ALL' },
] as const

const SPOKEN: Record<Metric, string> = {
  strength: 'Strength, estimated one-rep max',
  heaviest: 'Heaviest weight',
  volume: 'Volume',
  reps: 'Reps',
  extra: 'Extra weight',
  time: 'Time',
}

/** Value text of a metric: readout (with reps for HEAVIEST) and y labels. */
function valueText(metric: Metric, y: number): string {
  switch (metric) {
    case 'strength':
      return `${formatNumber(displayE1rm(y))} KG`
    case 'heaviest':
      return `${formatNumber(y)} KG`
    case 'volume':
      return `${formatVolume(y)} KG`
    case 'reps':
      return `${formatNumber(y)} REPS`
    case 'extra':
      return `+${formatNumber(y)} KG`
    case 'time':
      return formatClock(y)
  }
}

const axisText = (metric: Metric, y: number): string => (metric === 'time' ? formatClock(y) : metric === 'volume' ? formatVolume(y) : formatNumber(metric === 'strength' ? displayE1rm(y) : y))

/** Chart block of the exercise detail (spec 07 §4.4.2): metric, readout with ‹ ›, chart, range. */
export function ExerciseChart({ rows, kind, today }: { rows: readonly ProgressRow[]; kind: ExerciseKind; today: string }) {
  const hasExtra = rows.some((r) => r.max_added_kg !== null && Number(r.max_added_kg) > 0)
  const metrics = metricsFor(kind, hasExtra)
  const [metricPick, setMetricPick] = useState<Metric | null>(null)
  const metric = metricPick && metrics.includes(metricPick) ? metricPick : metrics[0]
  const [rangePick, setRangePick] = useState<Range | null>(null)
  const [selectedPick, setSelectedPick] = useState<string | null>(null)

  const all = useMemo(() => pointsFor(rows, metric), [rows, metric])
  const firstDate = all[0]?.x ?? today
  // Opens on ALL when 3M has fewer than 2 points (spec 07 Q8)
  const defaultRange: Range = inRange(all, '3M', today).length >= 2 ? '3M' : 'ALL'
  const range = rangePick ?? defaultRange
  const visible: ChartPoint[] = useMemo(() => inRange(all, range, today), [all, range, today])
  const recordId = recordPointId(all, metric, rows[0]?.workout_id)
  const shownRecord = recordId && visible.some((p) => p.id === recordId) ? recordId : null

  const selectedId = visible.some((p) => p.id === selectedPick) ? selectedPick : (visible[visible.length - 1]?.id ?? null)
  const index = visible.findIndex((p) => p.id === selectedId)
  const selected = index >= 0 ? visible[index] : null
  const selectedRow = selected ? rows.find((r) => r.workout_id === selected.id) : undefined

  const readout = selected
    ? metric === 'heaviest' && selectedRow?.top_weight_reps
      ? `${valueText(metric, selected.y)} × ${selectedRow.top_weight_reps}`
      : valueText(metric, selected.y)
    : ''

  const monthsWord = range === '3M' ? '3 months' : range === '1Y' ? 'a year' : 'all time'
  const record = shownRecord ? visible.find((p) => p.id === shownRecord) : undefined
  const ariaLabel = `${SPOKEN[metric]}, ${visible.length} ${visible.length === 1 ? 'session' : 'sessions'} in ${monthsWord}${
    visible.length > 1 ? `, from ${valueText(metric, visible[0].y).toLowerCase().replace('kg', 'kilograms')} to ${valueText(metric, visible[visible.length - 1].y).toLowerCase().replace('kg', 'kilograms')}` : ''
  }${record ? `. Record ${valueText(metric, record.y).toLowerCase().replace('kg', 'kilograms')} on ${longDate(record.x).replace(/^\w+ /, '')}` : ''}`

  return (
    <section className="flex flex-col gap-3" aria-label="Chart">
      {metrics.length > 1 ? (
        <SegmentedControl
          label="Chart value"
          value={metric}
          options={metrics.map((m) => ({ value: m, label: METRIC_LABEL[m] }))}
          onChange={(m) => {
            setMetricPick(m)
            setSelectedPick(null)
          }}
        />
      ) : null}
      <ChartReadout
        label={selected ? shortDate(selected.x).toUpperCase() : METRIC_LABEL[metric]}
        value={readout}
        prevLabel="Previous session"
        nextLabel="Next session"
        onPrev={index > 0 ? () => setSelectedPick(visible[index - 1].id) : null}
        onNext={index >= 0 && index < visible.length - 1 ? () => setSelectedPick(visible[index + 1].id) : null}
      />
      <LineChart
        points={visible}
        recordId={shownRecord}
        selectedId={selectedId}
        onSelect={setSelectedPick}
        format={(y) => axisText(metric, y)}
        ariaLabel={ariaLabel}
        from={rangeStart(range, today, firstDate)}
        to={today}
        marksKey={`${metric}-${range}`}
      />
      {visible.length === 1 ? <p className="type-body-s text-text-low">One more session to draw a line.</p> : null}
      <SegmentedControl label="Time range" value={range} options={RANGES} onChange={(r) => setRangePick(r)} />
    </section>
  )
}
