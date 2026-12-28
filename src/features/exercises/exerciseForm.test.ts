// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NO_GROUP, muscleOptions, nextIndex } from './exerciseFormLogic.ts'
import type { MuscleGroup } from './types.ts'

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
