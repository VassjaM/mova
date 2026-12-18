import { useMemo, useState } from 'react'
import { BarChart, HBarList, type Bar } from '../../components/BarChart'
import { Button } from '../../components/Button'
import { LineChart, StepChart } from '../../components/LineChart'
import { SegmentedControl } from '../../components/SegmentedControl'
import { monthGrid, weekState, type WeekState } from '../calendar/calendar'
import { CalendarGrid } from '../calendar/CalendarGrid'
import { shouldCelebrate, type CelebratedFlag, type GoalRow } from '../goals/goal'
import { liveRecordSet, EMPTY_BESTS } from '../progress/records'
import type { ChartPoint } from '../progress/chartData'
import { addDays, weekStartOf } from '../workouts/week'
import { Caption, Note, Section } from './Section'

// Local fake data only (spec 07 §11): nothing here touches the network or storage.
const TODAY = '2026-12-18'
const FAKE_MONTH = '2026-12'
const POINT_COUNTS = [0, 1, 2, 60] as const

function fakePoints(n: number): ChartPoint[] {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, x: addDays(TODAY, -(n - 1 - i) * 3), y: 60 + i * 0.5 + ((i * 7) % 5) }))
}

const SPARSE_WEIGHT: ChartPoint[] = [
  { id: 'a', x: '2026-02-10', y: 82 },
  { id: 'b', x: '2026-06-01', y: 80.5 },
  { id: 'c', x: '2026-11-20', y: 78.5 },
]

export function ProgressSection() {
  const [count, setCount] = useState<(typeof POINT_COUNTS)[number]>(60)
  const [drawKey, setDrawKey] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const points = useMemo(() => fakePoints(count), [count])
  const [stepKey, setStepKey] = useState(0)

  // Celebration rule checker (spec 07 §9.6)
  const [goal, setGoal] = useState<number | null>(3)
  const [workouts, setWorkouts] = useState(2)
  const [flag, setFlag] = useState<CelebratedFlag | null>(null)
  const [verdict, setVerdict] = useState('Press SAVE WORKOUT to test the rule.')
  const week = weekStartOf(TODAY)
  const save = () => {
    const next = workouts + 1
    const celebrate = shouldCelebrate({ workoutSaved: true, workoutWeek: week, currentWeek: week, count: next, goal, flag })
    setWorkouts(next)
    if (celebrate && goal !== null) setFlag({ weekStart: week, target: goal })
    setVerdict(celebrate ? `G3 plays (count ${next}, goal ${goal})` : `no celebration (count ${next}, goal ${goal ?? 'none'})`)
  }

  // Records checker (spec 07 §9.2)
  const [bestKg, setBestKg] = useState(100)
  const [sets, setSets] = useState([{ kg: 100, reps: 5 }, { kg: 102.5, reps: 3 }])
  const live = liveRecordSet(
    { ...EMPTY_BESTS, sessionCount: 3, weightKg: bestKg, e1rmKg: bestKg * (1 + 5 / 30) },
    sets.map((s) => ({ reps: s.reps, weightKg: s.kg, addedWeightKg: null, durationSec: null })),
    'weighted',
    false,
  )

  // Dashboard fake data
  const bars: Bar[] = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({ key: String(i), value: [0, 2, 3, 3, 1, 4, 3, 2, 0, 3, 4, 2][i], current: i === 11, empty: i < 1, goal: i < 1 ? null : 3 })),
    [],
  )
  const [view, setView] = useState<'week' | 'avg'>('week')
  const muscle = [
    { key: 'chest', label: 'Chest', value: view === 'week' ? 12 : 9.5, text: view === 'week' ? '12' : '9.5' },
    { key: 'back', label: 'Back', value: view === 'week' ? 6 : 10, text: view === 'week' ? '6' : '10' },
    { key: 'legs', label: 'Legs', value: view === 'week' ? 0 : 4.5, text: view === 'week' ? '0' : '4.5' },
  ]

  // Calendar fake month: trained days, two met weeks, a goal change
  const counts = useMemo(() => new Map([['2026-12-01', 1], ['2026-12-03', 2], ['2026-12-05', 1], ['2026-12-08', 1], ['2026-12-10', 1], ['2026-12-12', 1], ['2026-12-15', 1], ['2026-12-17', 1]]), [])
  const goals: GoalRow[] = [{ weekStart: '2026-11-30', target: 3 }]
  const weeks = useMemo(() => {
    const map = new Map<string, WeekState>()
    for (const row of monthGrid(FAKE_MONTH).rows) map.set(row.weekStart, weekState(row.weekStart, counts, goals))
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts])
  const [day, setDay] = useState('2026-12-17')

  return (
    <Section id="progress" title="Progress">
      <Caption>LineChart</Caption>
      <SegmentedControl label="Points" value={String(count) as `${(typeof POINT_COUNTS)[number]}`} options={POINT_COUNTS.map((n) => ({ value: String(n) as `${typeof n}`, label: `${n} POINTS` }))} onChange={(v) => setCount(Number(v) as (typeof POINT_COUNTS)[number])} />
      <LineChart
        points={points}
        recordId={points[points.length - 1]?.id ?? null}
        selectedId={selected ?? points[points.length - 1]?.id ?? null}
        onSelect={setSelected}
        format={(y) => String(Math.round(y))}
        ariaLabel="Fake strength chart"
        from={points[0]?.x ?? TODAY}
        to={TODAY}
        drawKey={drawKey}
        marksKey={`fake-${count}`}
      />
      <div>
        <Button variant="secondary" size="s" onClick={() => setDrawKey((k) => k + 1)}>
          REPLAY C1
        </Button>
      </div>

      <Caption>StepChart (sparse body weight, dashed last stretch)</Caption>
      <StepChart points={SPARSE_WEIGHT} selectedId="c" onSelect={() => {}} format={(y) => y.toFixed(1)} ariaLabel="Fake body weight" extendToToday minSpan={4} from="2026-01-01" to={TODAY} drawKey={stepKey} marksKey="fake-bw" />
      <div>
        <Button variant="secondary" size="s" onClick={() => setStepKey((k) => k + 1)}>
          REPLAY B2
        </Button>
      </div>

      <Caption>Celebration rule (§9.6)</Caption>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="s" onClick={save}>
          SAVE WORKOUT
        </Button>
        <Button variant="secondary" size="s" onClick={() => setGoal((g) => Math.max(1, (g ?? 3) - 1))}>
          LOWER GOAL
        </Button>
        <Button variant="secondary" size="s" onClick={() => setGoal((g) => Math.min(7, (g ?? 3) + 1))}>
          RAISE GOAL
        </Button>
        <Button variant="secondary" size="s" onClick={() => setGoal(null)}>
          DELETE GOAL
        </Button>
        <Button
          variant="ghost"
          size="s"
          onClick={() => {
            setGoal(3)
            setWorkouts(2)
            setFlag(null)
            setVerdict('Reset.')
          }}
        >
          RESET
        </Button>
      </div>
      <Note>
        {workouts} workouts, goal {goal ?? 'none'}, flag {flag ? `${flag.target}` : 'none'}. {verdict}
      </Note>

      <Caption>Records table (§9.2): previous best {bestKg} kg</Caption>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="s" onClick={() => setBestKg((v) => v + 2.5)}>
          BEST +2.5
        </Button>
        <Button variant="secondary" size="s" onClick={() => setBestKg((v) => Math.max(0, v - 2.5))}>
          BEST −2.5
        </Button>
        <Button variant="secondary" size="s" onClick={() => setSets((s) => [...s, { kg: (s[s.length - 1]?.kg ?? 100) + 2.5, reps: 3 }])}>
          ADD HEAVIER SET
        </Button>
        <Button variant="ghost" size="s" onClick={() => setSets([])}>
          CLEAR SETS
        </Button>
      </div>
      <Note>
        {sets.map((s, i) => `${i + 1}: ${s.kg} × ${s.reps}${live?.index === i ? ' (gold)' : ''}`).join(' | ') || 'No sets.'}
      </Note>

      <Caption>Calendar (K1 to K3)</Caption>
      <CalendarGrid month={FAKE_MONTH} first="2026-01" last={FAKE_MONTH} today={TODAY} counts={counts} weeks={weeks} selected={day} onSelect={setDay} onChange={() => {}} revealKey={FAKE_MONTH} />

      <Caption>Dashboard bars (D1 and D2)</Caption>
      <BarChart bars={bars} max={4} ariaLabel="Fake consistency" reveal leftLabel="29 SEP" rightLabel="THIS WEEK" />
      <SegmentedControl label="View" value={view} options={[{ value: 'week', label: 'THIS WEEK' }, { value: 'avg', label: '4-WEEK AVG' }]} onChange={setView} />
      <HBarList rows={muscle} max={12} reveal />
    </Section>
  )
}
