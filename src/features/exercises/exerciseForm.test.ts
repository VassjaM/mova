// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  NO_GROUP,
  deleteArmedLabel,
  deleteNote,
  exerciseUsage,
  lockedTypeNote,
  muscleOptions,
  nameClash,
  nextIndex,
  routinesUsing,
  updateOf,
  usedInLocalWork,
  valuesOf,
} from './exerciseFormLogic.ts'
import { manageErrorOf } from './manageError.ts'
import type { CatalogExercise, MuscleGroup } from './types.ts'

const groups: MuscleGroup[] = [
  { key: 'legs', label: 'Legs', sortOrder: 2 },
  { key: 'cardio', label: 'Cardio', sortOrder: 99 },
  { key: 'chest', label: 'Chest', sortOrder: 1 },
]

test('muscleOptions: sort order, no cardio, NONE last with a spoken name', () => {
  const options = muscleOptions(groups)
  assert.deepEqual(options.map((o) => o.value), ['chest', 'legs', NO_GROUP])
  assert.equal(options[0].label, 'CHEST')
  assert.equal(options[2].ariaLabel, 'None, listed under Other')
})

test('nextIndex: arrows wrap, Home / End jump, other keys are ignored', () => {
  assert.equal(nextIndex('ArrowRight', 3, 4), 0)
  assert.equal(nextIndex('ArrowDown', 1, 4), 2)
  assert.equal(nextIndex('ArrowLeft', 0, 4), 3)
  assert.equal(nextIndex('ArrowUp', 2, 4), 1)
  assert.equal(nextIndex('Home', 2, 4), 0)
  assert.equal(nextIndex('End', 0, 4), 3)
  assert.equal(nextIndex('a', 0, 4), null)
})

const own = (extra: Partial<CatalogExercise> = {}): CatalogExercise => ({
  id: 'e1',
  userId: 'u1',
  name: 'Kettlebell swing',
  kind: 'weighted',
  muscleGroup: 'glutes',
  allowsAddedWeight: false,
  cardioMetric: null,
  ...extra,
})

test('exerciseUsage: a missing records cache is unknown, a missing entry with a cache is never logged', () => {
  const base = { id: 'e1', inLocalWork: false, serverRefused: false }
  assert.deepEqual(exerciseUsage({ ...base, byExercise: null }), { state: 'unknown' })
  assert.deepEqual(exerciseUsage({ ...base, byExercise: {} }), { state: 'never' })
  assert.deepEqual(exerciseUsage({ ...base, byExercise: { e1: { sessionCount: 14 } } }), { state: 'logged', sessions: 14 })
  assert.deepEqual(exerciseUsage({ ...base, byExercise: { other: { sessionCount: 3 } } }), { state: 'never' })
})

test('exerciseUsage: local work and a server refusal lock it, logged sessions win the wording', () => {
  const base = { id: 'e1', byExercise: {} }
  assert.deepEqual(exerciseUsage({ ...base, inLocalWork: true, serverRefused: false }), { state: 'local' })
  assert.deepEqual(exerciseUsage({ ...base, inLocalWork: false, serverRefused: true }), { state: 'logged', sessions: null })
  assert.deepEqual(exerciseUsage({ id: 'e1', byExercise: { e1: { sessionCount: 2 } }, inLocalWork: true, serverRefused: true }), { state: 'logged', sessions: 2 })
})

test('lockedTypeNote and deleteNote say why', () => {
  assert.equal(lockedTypeNote({ state: 'logged', sessions: 14 }), 'Fixed: logged in 14 sessions.')
  assert.equal(lockedTypeNote({ state: 'logged', sessions: 1 }), 'Fixed: logged in 1 session.')
  assert.equal(lockedTypeNote({ state: 'local' }), "Fixed: it's in an unsaved workout.")
  assert.match(deleteNote({ state: 'logged', sessions: 14 }), /^Logged in 14 sessions, so it can't be deleted\. Archive it instead\.$/)
  assert.match(deleteNote({ state: 'local' }), /unsaved workout/)
  assert.match(deleteNote({ state: 'never' }), /never logged/)
})

test('deleteArmedLabel names the routines it leaves', () => {
  assert.equal(deleteArmedLabel(0), 'TAP AGAIN TO DELETE')
  assert.equal(deleteArmedLabel(1), 'TAP AGAIN · ALSO LEAVES 1 ROUTINE')
  assert.equal(deleteArmedLabel(2), 'TAP AGAIN · ALSO LEAVES 2 ROUTINES')
  assert.equal(routinesUsing([{ exercises: [{ exerciseId: 'e1' }] }, { exercises: [] }, { exercises: [{ exerciseId: 'x' }, { exerciseId: 'e1' }] }], 'e1'), 2)
})

test('usedInLocalWork: draft and outbox of this user', () => {
  const draft = { exercises: [{ exerciseId: 'e1' }] }
  const item = (userId: string, id: string) => ({ userId, payload: { exercises: [{ exercise_id: id }] } })
  assert.equal(usedInLocalWork(draft, [], 'u1', 'e1'), true)
  assert.equal(usedInLocalWork(null, [item('u1', 'e1')], 'u1', 'e1'), true)
  assert.equal(usedInLocalWork(null, [item('u2', 'e1')], 'u1', 'e1'), false)
  assert.equal(usedInLocalWork(draft, [], 'u1', 'e2'), false)
})

test('manageErrorOf maps the server codes of spec 18 §9.4', () => {
  assert.equal(manageErrorOf({ code: '23505', message: 'duplicate key' }), 'duplicate')
  assert.equal(manageErrorOf({ code: 'P0001', message: 'exercise_type_locked' }), 'type_locked')
  assert.equal(manageErrorOf({ code: 'P0001', message: 'exercise_in_use' }), 'in_use')
  assert.equal(manageErrorOf({ message: 'TypeError: Failed to fetch' }), 'failed')
})

test('nameClash: case-insensitive, archived ones count and are named', () => {
  const archived = [{ id: 'a1', name: 'Hip Thrust' }]
  assert.deepEqual(nameClash(' hip thrust ', ['plank'], archived), { kind: 'archived', id: 'a1' })
  assert.deepEqual(nameClash('Plank', ['plank'], archived), { kind: 'active' })
  assert.equal(nameClash('Squat', ['plank'], archived), null)
  assert.equal(nameClash('   ', ['plank'], archived), null)
})

test('updateOf: null when nothing changed, type columns only when they changed', () => {
  const e = own()
  assert.equal(updateOf(e, valuesOf(e)), null)
  assert.deepEqual(updateOf(e, { ...valuesOf(e), name: ' Swing ' }), { name: 'Swing', muscleGroup: 'glutes' })
  assert.deepEqual(updateOf(e, { ...valuesOf(e), group: NO_GROUP }), { name: 'Kettlebell swing', muscleGroup: null })
  assert.deepEqual(updateOf(e, { ...valuesOf(e), kind: 'bodyweight', allowsAdded: true }), {
    name: 'Kettlebell swing',
    muscleGroup: 'glutes',
    kind: 'bodyweight',
    allowsAddedWeight: true,
    cardioMetric: null,
  })
})

test('updateOf: weights to cardio sends kind, group and metric together; cardio back resets the metric', () => {
  const e = own()
  assert.deepEqual(updateOf(e, { ...valuesOf(e), kind: 'cardio', metric: 'km_pace' }), {
    name: 'Kettlebell swing',
    muscleGroup: 'cardio',
    kind: 'cardio',
    allowsAddedWeight: false,
    cardioMetric: 'km_pace',
  })
  const run = own({ kind: 'cardio', muscleGroup: 'cardio', cardioMetric: 'km_speed' })
  assert.equal(updateOf(run, valuesOf(run)), null)
  assert.deepEqual(updateOf(run, { ...valuesOf(run), metric: 'time' }), { name: 'Kettlebell swing', muscleGroup: 'cardio', cardioMetric: 'time' })
  assert.deepEqual(updateOf(run, { ...valuesOf(run), kind: 'timed', group: 'core' }), {
    name: 'Kettlebell swing',
    muscleGroup: 'core',
    kind: 'timed',
    allowsAddedWeight: false,
    cardioMetric: null,
  })
})

test('updateOf: leaving bodyweight with + kg on switches it off in the same update', () => {
  const pull = own({ kind: 'bodyweight', allowsAddedWeight: true })
  const update = updateOf(pull, { ...valuesOf(pull), kind: 'timed' })
  assert.equal(update?.allowsAddedWeight, false)
  assert.equal(updateOf(pull, { ...valuesOf(pull), allowsAdded: false })?.allowsAddedWeight, false)
})
