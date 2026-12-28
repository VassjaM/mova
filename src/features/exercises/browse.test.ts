// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { QUICK_ACTIVITIES, groupActivities, quickActivities } from '../cardio/activities.ts'
import { favouriteRows, groupRows, groupTiles, mostUsed, pickSummary, recentFallback } from './browse.ts'
import { viewFromKey, viewKeyOf } from './browse/viewKey.ts'
import { applyOps, setOp, settleOp } from './favouritesLogic.ts'
import { ownRows, withAppended, yoursLine } from './yours.ts'
import { yoursMeta } from './yoursMeta.ts'
import type { CatalogExercise, MuscleGroup } from './types.ts'

const groups: MuscleGroup[] = [
  { key: 'back', label: 'Back', sortOrder: 20 },
  { key: 'chest', label: 'Chest', sortOrder: 10 },
  { key: 'legs', label: 'Legs', sortOrder: 30 },
  { key: 'cardio', label: 'Cardio', sortOrder: 120 },
]

let n = 0
const ex = (name: string, muscleGroup: string | null, extra: Partial<CatalogExercise> = {}): CatalogExercise => ({
  id: `id-${++n}`,
  userId: null,
  name,
  kind: 'weighted',
  muscleGroup,
  allowsAddedWeight: false,
  ...extra,
})
const bests = (sessionCount: number, lastDate: string | null) => ({
  sessionCount,
  lastDate,
  weightKg: null,
  weightReps: null,
  e1rmKg: null,
  reps: null,
  addedKg: null,
  addedReps: null,
  durationSec: null,
})

const bench = ex('Bench press', 'chest')
const fly = ex('Chest fly', 'chest')
const row = ex('Barbell row', 'back')
const squat = ex('Squat', 'legs')
const mine = ex('My move', null, { userId: 'me' })
const rows = [bench, fly, row, squat, mine]

test('groupTiles: sort order, OTHER before CARDIO, counts, picked, odd last box spans', () => {
  const run = ex('Running', 'cardio', { kind: 'cardio', slug: 'running' })
  const tiles = groupTiles([...rows, run], groups, { pickedIds: [bench.id, row.id, run.id], excludeIds: [fly.id] })
  assert.deepEqual(
    tiles.map((t) => t.key),
    ['chest', 'back', 'legs', 'other', 'cardio'],
  )
  assert.equal(tiles[0].count, 1) // chest without the excluded fly
  assert.equal(tiles[0].picked, 1)
  assert.equal(tiles[4].wide, true)
  assert.equal(tiles[4].spanFull, false)
  // 4 strength boxes (chest, back, legs, other) is even: nobody spans
  assert.equal(tiles.filter((t) => t.spanFull).length, 0)
  const odd = groupTiles([bench, row, squat], groups)
  assert.equal(odd[2].spanFull, true)
})

test('groupTiles: no OTHER box without ungrouped customs, no box for an empty group', () => {
  const tiles = groupTiles([bench], groups)
  assert.deepEqual(
    tiles.map((t) => t.key),
    ['chest'],
  )
})

test('favouriteRows are A-Z and limited', () => {
  const list = favouriteRows(rows, new Set([squat.id, bench.id, row.id]), 2)
  assert.deepEqual(
    list.map((e) => e.name),
    ['Barbell row', 'Bench press'],
  )
})

test('mostUsed: 91-day window, sessions desc, skips excluded, needs bests', () => {
  const today = '2026-12-22'
  const stats = {
    [bench.id]: bests(10, '2026-12-20'),
    [fly.id]: bests(10, '2026-12-21'),
    [row.id]: bests(30, '2026-09-22'), // 91 days ago: just outside (window is 2026-09-23 .. today)
    [squat.id]: bests(3, '2026-09-23'), // first day inside
    [mine.id]: bests(0, null),
  }
  assert.deepEqual(
    mostUsed(rows, stats, today).map((e) => e.name),
    ['Chest fly', 'Bench press', 'Squat'],
  )
  assert.deepEqual(
    mostUsed(rows, stats, today, new Set([fly.id]), 1).map((e) => e.name),
    ['Bench press'],
  )
  assert.deepEqual(mostUsed(rows, null, today), [])
})

test('recentFallback uses the last set dates', () => {
  const last = {
    [bench.id]: { sets: [], date: '2026-12-01' },
    [squat.id]: { sets: [], date: '2026-12-10' },
  }
  assert.deepEqual(
    recentFallback(rows, last, new Set(), 5).map((e) => e.name),
    ['Squat', 'Bench press'],
  )
})

test('groupRows: done first (picker: sessions, me: newest), the rest A-Z', () => {
  const stats = { [fly.id]: bests(5, '2026-12-01'), [bench.id]: bests(2, '2026-12-20') }
  const picker = groupRows([bench, fly, ex('Dip', 'chest')], stats, 'picker')
  assert.deepEqual(
    picker.done.map((e) => e.name),
    ['Chest fly', 'Bench press'],
  )
  assert.deepEqual(
    picker.notDone.map((e) => e.name),
    ['Dip'],
  )
  assert.deepEqual(
    groupRows([bench, fly], stats, 'me').done.map((e) => e.name),
    ['Bench press', 'Chest fly'],
  )
})

test('pickSummary drops names from the end until the line fits', () => {
  const names = ['Squat', 'Bench press', 'Row']
  assert.equal(pickSummary(names, () => true), 'Squat · Bench press · Row')
  assert.equal(pickSummary(names, (s) => s.length <= 18), 'Squat · +2')
  assert.equal(pickSummary(names, () => false), 'Squat · +2')
  assert.equal(pickSummary([], () => true), '')
})

test('favourites queue: wishes win, the last tap wins, settle only if unchanged', () => {
  assert.deepEqual([...applyOps(['a', 'b'], { b: false, c: true })].sort(), ['a', 'c'])
  const ops = setOp(setOp({}, 'x', true), 'x', false)
  assert.deepEqual(ops, { x: false })
  assert.deepEqual(settleOp({ x: true }, 'x', true), {})
  assert.deepEqual(settleOp({ x: false }, 'x', true), { x: false }) // changed while the call ran
})

const act = (name: string, slug: string | null, userId: string | null = null) =>
  ex(name, 'cardio', { kind: 'cardio', slug, userId, cardioMetric: 'time' })
const cardio = [
  act('HIIT', 'hiit'),
  act('Cycling', 'cycling'),
  act('Running', 'running'),
  act('Walking', 'walking'),
  act('Hiking', 'hiking'),
  act('Elliptical', 'elliptical'),
  act('Skipping', null, 'me'),
  act('New global', 'future-thing'),
]

test('groupActivities: fixed categories, MORE for unmapped globals, YOURS last, no empty groups', () => {
  const groupsOf = groupActivities(cardio)
  assert.deepEqual(
    groupsOf.map((g) => g.label),
    ['ON FOOT', 'BIKE & SWIM', 'MACHINES', 'WORKOUTS', 'MORE', 'YOURS'],
  )
  assert.deepEqual(
    groupsOf[0].items.map((e) => e.name),
    ['Running', 'Walking', 'Hiking'],
  )
  assert.deepEqual(groupActivities([act('Running', 'running')]).map((g) => g.label), ['ON FOOT'])
})

test('quickActivities: new member gets Running, Walking, Hiking, Cycling', () => {
  const list = quickActivities(cardio, new Set(), {}, {}, null, '2026-12-22')
  assert.equal(list.length, QUICK_ACTIVITIES)
  assert.deepEqual(
    list.map((e) => e.name),
    ['Running', 'Walking', 'Hiking', 'Cycling'],
  )
})

test('quickActivities: favourites first, then most used; the preselected one always fits', () => {
  const hiit = cardio[0]
  const elliptical = cardio[5]
  const stats = { [hiit.id]: bests(9, '2026-12-20'), [cardio[1].id]: bests(2, '2026-12-19') }
  const list = quickActivities(cardio, new Set([elliptical.id]), stats, {}, null, '2026-12-22')
  assert.deepEqual(
    list.map((e) => e.name),
    ['Elliptical', 'HIIT', 'Cycling', 'Running'],
  )
  const withPre = quickActivities(cardio, new Set([elliptical.id]), stats, {}, cardio[6].id, '2026-12-22')
  assert.equal(withPre.length, QUICK_ACTIVITIES)
  assert.equal(withPre[3].name, 'Skipping') // takes the 4th slot
  assert.equal(withPre[0].name, 'Elliptical')
})

test('quickActivities: a selected activity outside the quick set takes the last slot', () => {
  const stats = { [cardio[0].id]: bests(9, '2026-12-20') }
  const list = quickActivities(cardio, new Set(), stats, {}, cardio[5].id, '2026-12-22')
  assert.equal(list.length, QUICK_ACTIVITIES)
  assert.equal(list[QUICK_ACTIVITIES - 1].id, cardio[5].id)
  assert.equal(list.filter((e) => e.id === cardio[5].id).length, 1)
})

// ---------- YOURS (spec 18 §6.2) ----------

test('viewFromKey: the old archived key opens YOURS, unknown keys the home view', () => {
  assert.deepEqual(viewFromKey('archived'), { kind: 'yours' })
  assert.deepEqual(viewFromKey('yours'), { kind: 'yours' })
  assert.deepEqual(viewFromKey('favourites'), { kind: 'favourites' })
  assert.deepEqual(viewFromKey('group:legs'), { kind: 'group', key: 'legs' })
  assert.deepEqual(viewFromKey('nonsense'), { kind: 'home' })
  assert.deepEqual(viewFromKey(null), { kind: 'home' })
  assert.equal(viewKeyOf({ kind: 'yours' }), 'yours')
})

test('ownRows: own exercises only, A-Z', () => {
  const rows = [ex('Zottman curl', 'back'), ex('Cable kickback', 'legs', { userId: 'u1' }), ex('Arm swing', null, { userId: 'u1' })]
  assert.deepEqual(ownRows(rows).map((e) => e.name), ['Arm swing', 'Cable kickback'])
})

test('yoursLine: archived count first, then made by you, then the invitation', () => {
  assert.equal(yoursLine(4, 1), '1 archived')
  assert.equal(yoursLine(0, 2), '2 archived')
  assert.equal(yoursLine(3, 0), 'Made by you')
  assert.equal(yoursLine(0, 0), 'Create your own')
})

test('yoursMeta: group, type and sessions; cardio shows its metric; archived ends with archived', () => {
  const squat = ex('Cable kickback', 'legs', { userId: 'u1' })
  assert.equal(yoursMeta(squat, groups, 6, false), 'Legs · Weights · 6 sessions')
  assert.equal(yoursMeta(squat, groups, 1, false), 'Legs · Weights · 1 session')
  assert.equal(yoursMeta(ex('Hip airplane', null, { userId: 'u1', kind: 'timed' }), groups, 0, false), 'Other · Time · not done yet')
  const rope = ex('Skipping rope', 'cardio', { userId: 'u1', kind: 'cardio', cardioMetric: 'km_pace' })
  assert.equal(yoursMeta(rope, groups, 3, false), 'Cardio · km · pace · 3 sessions')
  assert.equal(yoursMeta({ ...rope, cardioMetric: 'time' }, groups, 0, false), 'Cardio · not done yet')
  assert.equal(yoursMeta(ex('Old row', 'back', { userId: 'u1' }), groups, 9, true), 'Back · Weights · 9 sessions · archived')
})

test('withAppended adds a row once: an id that is already listed is not added again', () => {
  const a = ex('Squat', 'legs')
  const b = ex('Plank', 'core')
  assert.deepEqual(withAppended([a], b).map((e) => e.id), [a.id, b.id])
  assert.deepEqual(withAppended([a, b], b).map((e) => e.id), [a.id, b.id])
})
