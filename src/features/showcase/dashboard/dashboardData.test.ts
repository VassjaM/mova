/** The dashboard persona (spec 20 §9.5, §17 #11): deterministic, plausible, and all views agree. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, weekStartOf } from '../../workouts/week.ts'
import { HOLD_STAGE, runningRows, squatRows } from '../data.ts'
import { generateDays, rangeData, WEEKLY_GOAL, type Day, type Range, type Totals } from './dashboardData.ts'

const FROZEN = '2026-12-23'
const RANGES: Range[] = ['12w', '12m']

/** Every weekday, both sides of a month and a year boundary, both DST changes, 29 February. */
const DATES = [
  ...Array.from({ length: 7 }, (_, i) => addDays('2026-12-21', i)),
  '2026-11-30', '2026-12-01', '2026-12-29', '2026-12-31', '2027-01-01', '2027-01-04',
  '2026-03-29', '2026-03-30', '2026-10-25', '2026-10-26', '2028-02-29', '2028-03-01',
]

const sumOf = (list: readonly Totals[], key: keyof Totals): number => list.reduce((n, item) => n + item[key], 0)

test('the generator is deterministic', () => {
  assert.deepEqual(generateDays(FROZEN), generateDays(FROZEN))
})

test('totals of the frozen day', () => {
  const days = generateDays(FROZEN)
  const snapshot = RANGES.map((range) => {
    const { totals, before } = rangeData(days, FROZEN, range)
    return { totals, before }
  })
  assert.deepEqual(snapshot, SNAPSHOT)
})

test('all views agree with the generated days, on any date', () => {
  for (const today of DATES) {
    const days = generateDays(today)
    assert.equal(days.at(-1)!.date, today, today)
    assert.equal(new Set(days.map((d) => d.date)).size, days.length, today)

    for (const range of RANGES) {
      const data = rangeData(days, today, range)
      const where = `${today} ${range}`
      const inRange = days.filter((d) => d.date >= data.from)
      const workouts = inRange.flatMap((d) => d.workouts)

      // Periods follow each other without a gap, and the tiles are their sum
      assert.equal(data.periods.length, 12, where)
      data.periods.slice(1).forEach((p, i) => assert.equal(p.from, addDays(data.periods[i]!.to, 1), where))
      assert.ok(data.periods.at(-1)!.from <= today && today <= data.periods.at(-1)!.to, where)
      for (const key of ['workouts', 'volumeKg', 'seconds', 'cardioM'] as const) {
        assert.equal(data.totals[key], sumOf(data.periods, key), `${where} ${key}`)
      }
      assert.equal(data.totals.workouts, workouts.length, where)
      assert.ok(data.before.workouts > 0, where)

      // Heatmap and summary line
      const cells = data.columns.flatMap((c) => c.cells)
      assert.equal(sumOf(cells.map((c) => ({ workouts: c.count, volumeKg: 0, seconds: 0, cardioM: 0 })), 'workouts'), data.totals.workouts, where)
      assert.ok(cells.every((c) => c.state === 'day' || c.count === 0), where)
      assert.equal(cells.filter((c) => c.state === 'day').length, data.totalDays, where)
      assert.equal(cells.filter((c) => c.count > 0).length, data.trainedDays, where)
      // Gold cells, the summary and the table count the same days
      assert.equal(cells.filter((c) => c.count >= 2).length, data.doubleDays, where)
      assert.equal(data.periodDoubleDays.reduce((n, x) => n + x, 0), data.doubleDays, where)
      assert.equal(data.columns.filter((c) => c.cells.reduce((n, x) => n + x.count, 0) >= WEEKLY_GOAL).length, data.metWeeks, where)
      assert.equal(data.columns.at(-1)!.from, weekStartOf(today), where)
      if (range === '12w') assert.equal(data.columns.length, 12, where)
      else assert.ok(data.columns.length >= 48 && data.columns.length <= 53, `${where} ${data.columns.length}`)

      // Muscle groups
      assert.equal(
        data.muscles.reduce((n, m) => n + m.sets, 0),
        workouts.reduce((n, w) => n + w.sets, 0),
        where,
      )

      // Records lie in the range, on a day with the matching workout
      for (const record of data.records) {
        assert.ok(record.date >= data.from && record.date <= today, `${where} ${record.key}`)
        const onDay = days.find((d) => d.date === record.date)!.workouts
        assert.ok(onDay.some((w) => (w.kind === (record.key === 'run' || record.key === 'ride' ? record.key : 'strength'))), `${where} ${record.key}`)
      }
      assert.equal(data.records.length, range === '12w' ? 3 : 6, where)
    }
  }
})

test('the story holds, on any date', () => {
  for (const today of DATES) {
    const days = generateDays(today)
    const week = (w: number): Day[] => days.filter((d) => weekStartOf(d.date) === addDays(weekStartOf(today), -7 * w))
    const count = (w: number): number => week(w).reduce((n, d) => n + d.workouts.length, 0)

    assert.equal(count(30) + count(31), 0, today)
    assert.equal(count(7), 1, today)
    assert.ok(week(0)[0]!.workouts.length > 0, `${today}: Monday of this week`)

    const all = days.flatMap((d) => d.workouts)
    const runs = all.filter((w) => w.kind === 'run')
    assert.equal(runs.filter((w) => w.metres >= 15_200).length, 1, today)
    assert.ok(runs.every((w) => w.metres >= 5000 && w.seconds / (w.metres / 1000) >= 288), today)
    const rides = all.filter((w) => w.kind === 'ride')
    assert.equal(rides.filter((w) => w.metres >= 42_000).length, 1, today)
    assert.ok(rides.every((w) => w.metres >= 20_000 && w.metres <= 42_000), today)
    assert.ok(all.filter((w) => w.kind === 'strength').every((w) => w.sets >= 16 && w.sets <= 24 && w.volumeKg >= 2800 && w.volumeKg <= 4600), today)

    const doubles = days.slice(-364).filter((d) => d.workouts.length > 1).length
    assert.ok(doubles >= 1 && doubles <= 10, `${today}: ${doubles} double days`)
  }
})

test('the latest ranges show progress', () => {
  for (const today of DATES) {
    const days = generateDays(today)
    const weeks = rangeData(days, today, '12w')
    for (const key of ['workouts', 'volumeKg', 'seconds', 'cardioM'] as const) {
      assert.ok(weeks.totals[key] > weeks.before[key], `${today} 12 weeks ${key}`)
    }
    const months = rangeData(days, today, '12m')
    const growth = months.totals.volumeKg / months.before.volumeKg
    assert.ok(growth > 1 && growth < 1.25, `${today} 12 months volume ${growth}`)
  }
})

test('the records agree with the other stages, dates included', () => {
  for (const today of DATES) {
    const records = rangeData(generateDays(today), today, '12m').records
    const byKey = new Map(records.map((r) => [r.key, r]))

    const squat = squatRows(today).find((r) => r.pr_weight)!
    assert.deepEqual([byKey.get('squat')!.date, byKey.get('squat')!.value, byKey.get('squat')!.reps], [squat.workout_date, squat.top_weight_kg, squat.top_weight_reps], today)

    const run = runningRows(today).find((r) => r.pr_distance)!
    assert.deepEqual([byKey.get('run')!.date, byKey.get('run')!.value], [run.workout_date, run.max_distance_m], today)

    assert.deepEqual([byKey.get('bench')!.value, byKey.get('bench')!.reps], [HOLD_STAGE.best.weightKg, HOLD_STAGE.best.reps], today)
  }
})

const SNAPSHOT: { totals: Totals; before: Totals }[] = [
  // 12w
  {
    totals: { workouts: 41, volumeKg: 91470, seconds: 151369, cardioM: 235200 },
    before: { workouts: 39, volumeKg: 81205, seconds: 137415, cardioM: 207900 },
  },
  // 12m
  {
    totals: { workouts: 160, volumeKg: 345180, seconds: 569537, cardioM: 792300 },
    before: { workouts: 159, volumeKg: 304890, seconds: 565387, cardioM: 730000 },
  },
]
