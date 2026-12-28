// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allLabel, allLine, favouritesLabel, favouritesLine, trainedRows, yoursLabel } from './meTiles.ts'
import { withArchived, withReplaced, withoutExercise } from './yours.ts'
import type { CatalogExercise } from './types.ts'

let n = 0
const ex = (name: string, userId: string | null = null): CatalogExercise => ({ id: `id-${++n}`, userId, name, kind: 'weighted', muscleGroup: 'chest', allowsAddedWeight: false })
const stat = (sessionCount: number, lastDate: string | null) => ({ sessionCount, lastDate })

test('trainedRows: newest session first, ties A-Z, untrained and unknown records left out', () => {
  const bench = ex('Bench press')
  const squat = ex('Squat')
  const plank = ex('Plank')
  const fresh = ex('Fresh')
  const rows = [squat, fresh, plank, bench]
  const records = { [bench.id]: stat(14, '2026-12-22'), [squat.id]: stat(11, '2026-12-15'), [plank.id]: stat(6, '2026-12-22'), [fresh.id]: stat(0, null) }
  assert.deepEqual(trainedRows(rows, records).map((e) => e.name), ['Bench press', 'Plank', 'Squat'])
  assert.deepEqual(trainedRows(rows, null), [])
  assert.deepEqual(trainedRows(rows, {}), [])
})

test('favouritesLine: invitation at 0, two names, +n for the rest', () => {
  assert.equal(favouritesLine([]), 'Star the ones you use most')
  assert.equal(favouritesLine([ex('Bench press')]), 'Bench press')
  assert.equal(favouritesLine([ex('Bench press'), ex('Running')]), 'Bench press · Running')
  assert.equal(favouritesLine([ex('A'), ex('B'), ex('C'), ex('D')]), 'A · B +2')
})

test('tile labels name count and context', () => {
  assert.equal(favouritesLabel([]), 'Favourites, 0')
  assert.equal(favouritesLabel([ex('Bench press'), ex('Running'), ex('Squat')]), 'Favourites, 3: Bench press, Running')
  assert.equal(yoursLabel(4, 1), 'Yours, 4 exercises, 1 archived')
  assert.equal(yoursLabel(0, 0), 'Yours, 0 exercises')
  assert.equal(allLabel(64, 23), 'All exercises, 64, 23 trained')
  assert.equal(allLabel(60, 0), 'All exercises, 60')
})

test('allLine: trained count or the invitation', () => {
  assert.equal(allLine(23), '23 trained · by muscle group')
  assert.equal(allLine(0), 'Browse by muscle group')
})

test('archived cache edits keep the list A-Z and never duplicate', () => {
  const old = ex('Old row', 'u1')
  const cable = ex('Cable kickback', 'u1')
  let list = withArchived([], old)
  list = withArchived(list, cable)
  assert.deepEqual(list.map((e) => e.name), ['Cable kickback', 'Old row'])
  assert.equal(withArchived(list, old).length, 2)
  assert.deepEqual(withReplaced(list, { ...old, name: 'Aa row' }).map((e) => e.name), ['Aa row', 'Cable kickback'])
  assert.deepEqual(withoutExercise(list, old.id).map((e) => e.name), ['Cable kickback'])
  assert.deepEqual(withoutExercise(list, 'unknown'), list)
})
