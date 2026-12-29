/** The made-up crew must stay believable on whatever day the page is opened (spec 20 §9). */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, weekStartOf } from '../workouts/week.ts'
import { crewRows } from './data.ts'

// Monday 14 to Sunday 20 December 2026
const WEEK = Array.from({ length: 7 }, (_, i) => addDays('2026-12-14', i))

test('no member has more workouts than days up to the last one, on every weekday', () => {
  for (const today of WEEK) {
    const weekStart = weekStartOf(today)
    for (const row of crewRows(today)) {
      const last = row.last_workout_date!
      assert.ok(last >= weekStart && last <= today, `${today} ${row.username}: last workout ${last}`)
      let days = 1
      while (addDays(weekStart, days - 1) < last) days++
      const count = row.week_counts![0]!
      assert.ok(count >= 1 && count <= days, `${today} ${row.username}: ${count} workouts in ${days} days`)
    }
  }
})
