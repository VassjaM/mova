import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from '../../../animations/useReducedMotion'
import { BarChart, HBarList, type Bar } from '../../../components/BarChart'
import { Button } from '../../../components/Button'
import { ChartReadout } from '../../../components/ChartReadout'
import { LivingBlob } from '../../../components/LivingBlob'
import { RollingNumber } from '../../../components/RollingNumber'
import { SegmentedControl } from '../../../components/SegmentedControl'
import { announce, mountAnnouncer } from '../../../lib/announce'
import { formatNumber } from '../../../lib/format'
import { gsap, useGSAP } from '../../../lib/gsap'
import { duration, ease, sequence } from '../../../lib/motion'
import { distanceParts, formatTotalTime, totalTimeParts } from '../../cardio/format'
import { useToday } from '../../workouts/useToday'
import { formatVolume } from '../../workouts/summary'
import { weekStartOf } from '../../workouts/week'
import { useListMotion } from '../showcaseMotion'
import { useSeen } from '../useSeen'
import { ConsistencyHeatmap } from './ConsistencyHeatmap'
import { generateDays, PERIODS, rangeData, type Period, type Range, type RangeData } from './dashboardData'
import { DashboardTable } from './DashboardTable'
import { axisStart, periodSpoken, periodTitle, periodValue, rangeSpoken, summaryLine, unitOf } from './labels'
import { RecordTimeline } from './RecordTimeline'
import { ScrubBars } from './ScrubBars'

const RANGES = [
  { value: '12w', label: '12 weeks' },
  { value: '12m', label: '12 months' },
] as const

const LATEST = PERIODS - 1
const ANNOUNCE_DELAY_MS = 300 // after the last arrow press, like ChartReadout
const TABLE_ID = 'dashboard-table'

/** The entrance plays once per page load. */
let entered = false

/** Columns of the heatmap that the period covers. */
function columnsOf(data: RangeData, period: Period): [number, number] {
  const column = (date: string): number => Math.max(0, data.columns.findIndex((c) => c.from === weekStartOf(date)))
  return [column(period.from), column(period.to < data.today ? period.to : data.today)]
}

/** M6: range, one selected period and the views that follow it (spec 20 §6.8). */
export function DashboardStage() {
  const today = useToday()
  const data = useMemo(() => {
    const days = generateDays(today)
    return { '12w': rangeData(days, today, '12w'), '12m': rangeData(days, today, '12m') }
  }, [today])

  const [range, setRange] = useState<Range>('12w')
  // Heatmap and records change their data halfway through their crossfade
  const [fadedRange, setFadedRange] = useState<Range>('12w')
  const [selection, setSelection] = useState({ index: LATEST, direct: false })
  const [tableOpen, setTableOpen] = useState(false)
  const [tableMounted, setTableMounted] = useState(false)

  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLDivElement>(null)
  const entrance = useRef<gsap.core.Timeline | null>(null)
  const announceTimer = useRef<number | undefined>(undefined)
  const [playedBefore] = useState(() => entered)
  const seen = useSeen(rootRef, '20%') || playedBefore

  useListMotion(tableRef, tableOpen, () => setTableMounted(false))

  useEffect(() => {
    mountAnnouncer()
    return () => window.clearTimeout(announceTimer.current)
  }, [])

  // SC9
  const { contextSafe } = useGSAP(
    () => {
      const root = rootRef.current
      if (!root || entered) return
      const blocks = gsap.utils.toArray<HTMLElement>('[data-block]', root)
      const travel = reduced ? 0 : sequence.progress.blockY
      if (!seen) return void gsap.set(blocks, { opacity: 0, y: travel })

      const { blockDelays, barsAfter, recordDelays, prScale } = sequence.progress
      const tl = gsap.timeline({ defaults: { ease: ease.snappy }, onComplete: () => void (entered = true) })
      blocks.forEach((block, i) => {
        tl.fromTo(
          block,
          { opacity: 0, y: travel },
          { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, clearProps: 'opacity,transform' },
          reduced ? 0 : blockDelays[i],
        )
      })
      if (!reduced) {
        tl.fromTo('[data-wipe]', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: duration.emphasis, clearProps: 'clipPath' }, blockDelays[2]! + barsAfter)
        gsap.utils.toArray<HTMLElement>('[data-dot]', root).forEach((dot, i) => {
          const delay = recordDelays[Math.min(i, recordDelays.length - 1)]!
          // After the block with the axis has appeared
          tl.fromTo(dot, { opacity: 0, scale: prScale }, { opacity: 1, scale: 1, duration: duration.base, clearProps: 'opacity,transform' }, blockDelays[4]! + duration.base + delay)
        })
      }
      entrance.current = tl
    },
    { scope: rootRef, dependencies: [seen, reduced], revertOnUpdate: true },
  )

  /**
   * D1 is a staggered tween: left running, it would pull a bar back after D2 has moved it. The whole
   * tween is killed, because killTweensOf keeps the children of a stagger that have not started yet.
   */
  const stopGrowth = (selector: string) => {
    const root = rootRef.current
    if (root) gsap.getTweensOf(root.querySelectorAll(selector)).forEach((tween) => tween.kill())
  }

  const select = (index: number, direct: boolean) => {
    window.clearTimeout(announceTimer.current)
    if (index === selection.index) return
    stopGrowth('[data-bar]')
    setSelection({ index, direct })
  }

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in the click handler
  const changeRange = contextSafe((next: Range) => {
    if (next === range) return
    window.clearTimeout(announceTimer.current)
    entrance.current?.progress(1)
    stopGrowth('[data-bar], [data-fill]')
    setRange(next)
    setSelection({ index: LATEST, direct: false })
    announce(rangeSpoken(data[next]))

    // SC10
    const nodes = rootRef.current?.querySelectorAll('[data-fade]') ?? []
    if (reduced) {
      gsap.killTweensOf(nodes)
      gsap.set(nodes, { clearProps: 'opacity' })
      setFadedRange(next)
      return
    }
    gsap.to(nodes, {
      opacity: 0,
      duration: duration.fast,
      ease: ease.snappy,
      overwrite: true,
      onComplete: () => {
        setFadedRange(next)
        gsap.to(nodes, { opacity: 1, duration: duration.base, ease: ease.snappy, clearProps: 'opacity' })
      },
    })
  })

  const current = data[range]
  const faded = data[fadedRange]
  const period = current.periods[selection.index]!
  const fadedPeriod = faded.periods[selection.index]!
  const unit = unitOf(current)

  // The arrows keep the focus, so the slider's value text is not read: say it for them
  const step = (delta: number) => {
    const index = selection.index + delta
    select(index, false)
    announceTimer.current = window.setTimeout(() => announce(periodSpoken(current, current.periods[index]!)), ANNOUNCE_DELAY_MS)
  }

  // Stable between renders, or BarChart would start its tweens again (e.g. on the table toggle)
  const bars = useMemo<Bar[]>(() => current.periods.map((p, i) => ({ key: `p${i}`, value: p.volumeKg, current: i === selection.index })), [current, selection.index])
  const barMax = Math.max(1, ...current.periods.map((p) => p.volumeKg))
  const muscles = useMemo(() => current.muscles.map((m) => ({ key: m.muscle, label: m.muscle, value: m.sets, text: String(m.sets) })), [current])
  const muscleMax = Math.max(1, ...muscles.map((m) => m.value))
  const growKey = seen ? 'seen' : 'waiting'
  const reveal = seen && !playedBefore
  const counted = seen || reduced

  const weeks = range === '12w' ? '12 weeks' : '12 months'
  const tiles = [
    { label: 'Workouts', value: current.totals.workouts, format: formatNumber, unit: '', before: formatNumber(current.before.workouts) },
    { label: 'Volume', value: current.totals.volumeKg, format: formatVolume, unit: 'KG', before: formatVolume(current.before.volumeKg) },
    {
      label: 'Training time',
      value: current.totals.seconds,
      format: (sec: number) => totalTimeParts(sec).value,
      unit: totalTimeParts(current.totals.seconds).unit,
      before: formatTotalTime(current.before.seconds, true),
    },
    {
      label: 'Cardio',
      value: current.totals.cardioM,
      format: (m: number) => distanceParts(m, 'km_pace', 'total').value,
      unit: 'KM',
      before: `${distanceParts(current.before.cardioM, 'km_pace', 'total').value} km`,
    },
  ]

  return (
    <div ref={rootRef} className="@container">
      <div className="flex flex-col gap-6">
        {/* A · persona, range and totals */}
        <div data-block className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 @min-[45rem]:flex-row @min-[45rem]:items-center @min-[45rem]:justify-between">
            <div className="flex min-h-8 items-center gap-2">
              <span aria-hidden="true" className="flex shrink-0">
                <LivingBlob username="show-persona" size="s" />
              </span>
              <p className="min-w-0">
                <span className="type-label text-text-hi">Your training</span> <span className="type-label-s text-text-low">· Made-up persona</span>
              </p>
            </div>
            <SegmentedControl label="Range" value={range} options={RANGES} onChange={(next) => changeRange(next)} />
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-3 @min-[45rem]:grid-cols-4">
            {tiles.map((tile) => (
              <div key={tile.label} className="min-w-0">
                <p className="type-title-m tabular text-text-hi">
                  {/* Before the entrance: the final shape in zeros, because only digits that already exist can roll */}
                  <RollingNumber value={counted ? tile.value : 0} format={counted ? tile.format : () => tile.format(tile.value).replace(/\d/g, '0')} className="whitespace-nowrap" />
                  {tile.unit ? <span className="type-label text-text-mid"> {tile.unit}</span> : null}
                </p>
                <p className="type-label-s text-text-mid">{tile.label}</p>
                <p className="type-body-s text-text-low">
                  {weeks} before: <span className="whitespace-nowrap">{tile.before}</span>
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 @min-[45rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {/* B · volume bars */}
          <div data-block className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">{unit === 'week' ? 'Weekly' : 'Monthly'} volume</h3>
            <ChartReadout
              announce={false}
              label={periodTitle(current, period)}
              value={periodValue(current, period)}
              onPrev={selection.index > 0 ? () => step(-1) : null}
              onNext={selection.index < LATEST ? () => step(1) : null}
              prevLabel={`Previous ${unit}`}
              nextLabel={`Next ${unit}`}
            />
            <div className="relative">
              <BarChart key={growKey} bars={bars} max={barMax} ariaLabel="" reveal={reveal} leftLabel={axisStart(current)} rightLabel={`This ${unit}`} />
              {/* A new range ends a running scrub */}
              <ScrubBars
                key={range}
                index={selection.index}
                count={PERIODS}
                label={`Selected ${unit}`}
                valueText={periodSpoken(current, period)}
                onSelect={select}
              />
            </div>
          </div>

          {/* C · consistency */}
          <div data-block className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">Consistency</h3>
            <div data-fade className="flex flex-col gap-2">
              <div data-wipe>
                <ConsistencyHeatmap columns={faded.columns} selection={columnsOf(faded, fadedPeriod)} direct={selection.direct} label={summaryLine(faded)} />
              </div>
              <p className="type-body-s text-text-low">Gold: 2 or more workouts. Line below: weekly goal met.</p>
              <p className="type-body-s text-text-mid">{summaryLine(faded)}</p>
            </div>
          </div>

          {/* D · muscle groups */}
          <div data-block className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">Muscle groups · sets</h3>
            <HBarList key={growKey} rows={muscles} max={muscleMax} reveal={reveal} />
          </div>

          {/* E · records */}
          <div data-block className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">Records</h3>
            <div data-fade>
              <RecordTimeline records={faded.records} from={faded.from} to={faded.today} selected={fadedPeriod} />
            </div>
          </div>
        </div>

        {/* F · table */}
        <div className="flex flex-col gap-2">
          <Button
            variant="ghost"
            size="s"
            className="-ml-3 self-start"
            aria-expanded={tableOpen}
            aria-controls={TABLE_ID}
            onClick={() => {
              setTableOpen(!tableOpen)
              setTableMounted(true)
            }}
          >
            {tableOpen ? 'Hide table' : 'Show as table'}
          </Button>
          <div id={TABLE_ID} ref={tableRef} className="min-w-0 empty:hidden">
            {tableMounted ? <DashboardTable data={current} /> : null}
          </div>
        </div>
      </div>
    </div>
  )
}
