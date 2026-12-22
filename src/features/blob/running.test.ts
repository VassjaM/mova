// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canRun, pickRunning } from './running.ts'

test('canRun: every gate must be open', () => {
  assert.equal(canRun({ allowed: true, onScreen: true, pageVisible: true }), true)
  assert.equal(canRun({ allowed: false, onScreen: true, pageVisible: true }), false)
  assert.equal(canRun({ allowed: true, onScreen: false, pageVisible: true }), false)
  assert.equal(canRun({ allowed: true, onScreen: true, pageVisible: false }), false)
})

test('pickRunning: at most max, top to bottom', () => {
  const candidates = [30, 10, 20, 40].map((top, id) => ({ id, own: false, top }))
  assert.deepEqual([...pickRunning(candidates, 2)].sort(), [1, 2])
})

test('pickRunning: your own blob always gets a slot, even from the bottom', () => {
  const candidates = [
    { id: 0, own: false, top: 10 },
    { id: 1, own: false, top: 20 },
    { id: 2, own: true, top: 900 },
  ]
  assert.deepEqual([...pickRunning(candidates, 1)], [2])
  assert.deepEqual([...pickRunning(candidates, 2)].sort(), [0, 2])
})

test('pickRunning: fewer candidates than slots, and a zero cap', () => {
  assert.equal(pickRunning([{ id: 0, own: false, top: 0 }], 16).size, 1)
  assert.equal(pickRunning([{ id: 0, own: false, top: 0 }], 0).size, 0)
  assert.equal(pickRunning([], 16).size, 0)
})
