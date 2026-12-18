import { useMemo, useState } from 'react'
import { BarChart, HBarList, type Bar } from '../../components/BarChart'
import { Button } from '../../components/Button'
import { LineChart, StepChart } from '../../components/LineChart'
import { SegmentedControl } from '../../components/SegmentedControl'
import { monthGrid, weekState, type WeekState } from '../calendar/calendar'
import { CalendarGrid } from '../calendar/CalendarGrid'
import { GoalCard } from '../goals/GoalCard'
import { goalChange, shouldCelebrate, shouldResetCelebration, type CelebratedFlag, type GoalRow } from '../goals/goal'
import type { WorkoutSavedEvent } from '../goals/saveEvent'
import { bodyWeightAt, type BodyWeightEntry } from '../profile/bodyWeight'
import { NewRecords, type RecordRow } from '../progress/NewRecords'
import { SetChip } from '../../components/SetChip'
import { e1rmKg, liveRecordSet, EMPTY_BESTS } from '../progress/records'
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

// Expected values come from the SQL side (spec 07 Appendix A, B and P3); the client must match them
const E1RM_CASES: { weight: number | null; reps: number | null; expected: number | null }[] = [
  { weight: 100, reps: 1, expected: 100 },
  { weight: 100, reps: 5, expected: 116.67 },
  { weight: 100, reps: 12, expected: 140 },
  { weight: 100, reps: 13, expected: null },
  { weight: null, reps: 5, expected: null },
  { weight: 102.25, reps: 3, expected: 112.48 },
  { weight: 60.75, reps: 9, expected: 78.98 },
]
const BW_LOG: BodyWeightEntry[] = [
  { measuredOn: '2026-03-01', kg: 80 },
  { measuredOn: '2026-06-01', kg: 81 },
]
const BW_CASES: { date: string; expected: number | null }[] = [
  { date: '2026-02-01', expected: 80 }, // before the first entry: the first one
  { date: '2026-03-01', expected: 80 },
  { date: '2026-05-31', expected: 80 },
  { date: '2026-06-01', expected: 81 },
  { date: '2026-12-18', expected: 81 },
]
const FAKE_RECORDS: RecordRow[] = [
  { exerciseId: 'a', name: 'Bench press', records: [{ type: 'weight', value: 102.5, reps: null, previous: 100 }, { type: 'e1rm', value: 118.5, reps: null, previous: 116.67 }] },
  { exerciseId: 'b', name: 'Pull-up', records: [{ type: 'reps', value: 12, reps: null, previous: 10 }] },
]
// A throwaway flag store: the real "last celebrated" flag of this device must not be touched here
const devFlags = (() => {
  let flag: CelebratedFlag | null = null
  return {
    get: () => flag,
    set: (_userId: string, next: CelebratedFlag) => void (flag = next),
    clear: () => void (flag = null),
  }
})()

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
  // Same call the Today ring makes after every goal or count change: the flag is forgotten when the goal is gone or the count fell below it
  const change = (nextGoal: number | null, nextCount: number, what: string) => {
    const reset = shouldResetCelebration({ currentWeek: week, goal: nextGoal, count: nextCount, countSettled: true, flag })
    setGoal(nextGoal)
    setWorkouts(nextCount)
    if (reset) setFlag(null)
    setVerdict(`${what}: ${reset ? 'celebration reset, the next goal-reaching save plays G3' : 'flag kept'}`)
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

  // Goal ring G3 / G4 replay (local fake data, spec 07 §4.1)
  const [ringKey, setRingKey] = useState(0)
  const [ringCount, setRingCount] = useState(2)
  const [ringGoal, setRingGoal] = useState(3)
  const [ringEvent, setRingEvent] = useState<WorkoutSavedEvent | null>(null)
  const ringRows: GoalRow[] = ringGoal === 3 ? [{ weekStart: '2026-11-30', target: 3 }] : [{ weekStart: '2026-11-30', target: 3 }, { weekStart: week, target: ringGoal }]
  const resetRing = () => {
    devFlags.clear()
    setRingEvent(null)
    setRingCount(2)
    setRingGoal(3)
    setRingKey((k) => k + 1)
  }

  // R1 / R2 replay
  const [recordKey, setRecordKey] = useState(0)
  const [chipRecord, setChipRecord] = useState(true)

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
        <Button variant="secondary" size="s" onClick={() => change(Math.max(1, (goal ?? 3) - 1), workouts, 'Goal lowered')}>
          LOWER GOAL
        </Button>
        <Button variant="secondary" size="s" onClick={() => change(Math.min(7, (goal ?? 3) + 1), workouts, 'Goal raised')}>
          RAISE GOAL
        </Button>
        <Button variant="secondary" size="s" onClick={() => change(null, workouts, 'Goal removed')}>
          DELETE GOAL
        </Button>
        <Button variant="secondary" size="s" onClick={() => change(goal, Math.max(0, workouts - 1), 'Workout deleted')}>
          DELETE WORKOUT
        </Button>
        <Button variant="secondary" size="s" onClick={() => change(3, workouts, 'Goal set to 3')}>
          SET GOAL 3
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

      <Caption>e1RM and body weight parity with SQL</Caption>
      <ul className="type-body-s tabular flex flex-col gap-1 text-text-mid">
        {E1RM_CASES.map((c) => {
          const got = e1rmKg(c.weight, c.reps)
          return (
            <li key={`${c.weight}-${c.reps}`}>
              e1rm_kg({c.weight ?? 'null'}, {c.reps ?? 'null'}) = {got ?? 'null'} (SQL {c.expected ?? 'null'}) {got === c.expected ? 'OK' : 'MISMATCH'}
            </li>
          )
        })}
        {BW_CASES.map((c) => {
          const got = bodyWeightAt(BW_LOG, c.date)
          return (
            <li key={c.date}>
              body_weight_at({c.date}) = {got ?? 'null'} (SQL {c.expected ?? 'null'}) {got === c.expected ? 'OK' : 'MISMATCH'}
            </li>
          )
        })}
      </ul>

      <Caption>Goal ring (G3 / G4)</Caption>
      <GoalCard
        key={ringKey}
        userId="dev-ui"
        count={ringCount}
        goal={ringGoal}
        countSettled
        change={goalChange(ringRows, week)}
        thisWeek={week}
        saveEvent={ringEvent}
        onOpen={() => {}}
        flagStore={devFlags}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="s"
          onClick={() => {
            // The save that reaches the goal: the one event that plays G3
            resetRing()
            window.setTimeout(() => {
              setRingCount(3)
              setRingEvent({ id: 'dev', week, at: Date.now() })
            }, 50)
          }}
        >
          REPLAY G3
        </Button>
        <Button
          variant="secondary"
          size="s"
          onClick={() => {
            // A goal edit that makes the week reached: no event, so a quiet gold only
            resetRing()
            window.setTimeout(() => setRingGoal(2), 50)
          }}
        >
          REPLAY G4
        </Button>
        <Button variant="ghost" size="s" onClick={resetRing}>
          RESET
        </Button>
      </div>

      <Caption>Record chip and NEW RECORDS (R1 / R2)</Caption>
      <div className="flex flex-wrap items-center gap-2">
        <SetChip key={`chip-${recordKey}`} text="3 · 102.5 × 5 · PR" label="Set 3, 102.5 kilograms, 5 reps, personal record. Edit." record={chipRecord} enter onClick={() => {}} />
        <Button
          variant="secondary"
          size="s"
          onClick={() => {
            setChipRecord(true)
            setRecordKey((k) => k + 1)
          }}
        >
          REPLAY R1
        </Button>
        <Button variant="ghost" size="s" onClick={() => setChipRecord((v) => !v)}>
          TOGGLE RECORD
        </Button>
      </div>
      <NewRecords key={`records-full-${recordKey}`} rows={FAKE_RECORDS} full startAfter={0} />
      <Note>Closed mode (opacity only):</Note>
      <NewRecords key={`records-closed-${recordKey}`} rows={FAKE_RECORDS} full={false} startAfter={0} />
      <div>
        <Button variant="secondary" size="s" onClick={() => setRecordKey((k) => k + 1)}>
          REPLAY R2
        </Button>
      </div>

      <Caption>Calendar (K1 to K3)</Caption>
      <CalendarGrid month={FAKE_MONTH} first="2026-01" last={FAKE_MONTH} today={TODAY} counts={counts} weeks={weeks} selected={day} onSelect={setDay} onChange={() => {}} revealKey={FAKE_MONTH} />

      <Caption>Dashboard bars (D1 and D2)</Caption>
      <BarChart bars={bars} max={4} ariaLabel="Fake consistency" reveal leftLabel="29 SEP" rightLabel="THIS WEEK" />
      <SegmentedControl label="View" value={view} options={[{ value: 'week', label: 'THIS WEEK' }, { value: 'avg', label: '4-WEEK AVG' }]} onChange={setView} />
      <HBarList rows={muscle} max={12} reveal />
    </Section>
  )
}
