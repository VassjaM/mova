// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RESTING_DAYS_OWN, POSES, crewMood, expressionOf, ownMood, type OwnMoodInput } from './mood.ts'
import { summaryMood } from './summaryMood.ts'

const TODAY = '2026-12-22'
const base: OwnMoodInput = { ready: true, goal: 3, count: 1, lastDate: '2026-12-20', today: TODAY, awake: false }

test('ownMood: not ready is idle, never a guess', () => {
  assert.equal(ownMood({ ...base, ready: false, count: 5, lastDate: TODAY }), 'idle')
})

test('ownMood: goal met is happy, also when the last workout is old', () => {
  assert.equal(ownMood({ ...base, count: 3 }), 'happy')
  assert.equal(ownMood({ ...base, count: 4, lastDate: '2026-11-01' }), 'happy')
})

test('ownMood: no goal never counts as met', () => {
  assert.equal(ownMood({ ...base, goal: null, count: 9 }), 'idle')
})

test('ownMood: a workout dated today is happy', () => {
  assert.equal(ownMood({ ...base, lastDate: TODAY }), 'happy')
})

test('ownMood: sleepy only with 0 this week and a last date 7+ days back', () => {
  const sleepyInput = { ...base, count: 0, lastDate: '2026-12-15' }
  assert.equal(RESTING_DAYS_OWN, 7)
  assert.equal(ownMood(sleepyInput), 'sleepy')
  assert.equal(ownMood({ ...sleepyInput, lastDate: '2026-12-16' }), 'idle') // 6 days: still awake
  assert.equal(ownMood({ ...sleepyInput, count: 1 }), 'idle')
})

test('ownMood: a tap wakes a sleepy blob for the session', () => {
  assert.equal(ownMood({ ...base, count: 0, lastDate: '2026-11-01', awake: true }), 'idle')
})

test('ownMood: never trained is idle, not sleepy', () => {
  assert.equal(ownMood({ ...base, count: 0, lastDate: null }), 'idle')
})

test('ownMood: goal and today win over sleepy', () => {
  // Cannot happen with real data (count 0 and a workout today), but the order is the spec's
  assert.equal(ownMood({ ...base, count: 0, lastDate: TODAY }), 'happy')
})

const row = { plain: false, tag: null, goalMet: false, showCounts: true } as const

test('crewMood: NEW winks, the positive tags and Goal met are happy', () => {
  assert.equal(crewMood({ ...row, tag: 'NEW' }), 'wink')
  assert.equal(crewMood({ ...row, tag: 'PR' }), 'happy')
  assert.equal(crewMood({ ...row, tag: 'BACK AT IT' }), 'happy')
  assert.equal(crewMood({ ...row, tag: 'ON FIRE' }), 'happy')
  assert.equal(crewMood({ ...row, goalMet: true }), 'happy')
})

test('crewMood: NEW wins over Goal met', () => {
  assert.equal(crewMood({ ...row, tag: 'NEW', goalMet: true }), 'wink')
})

test('crewMood: nothing to say is idle', () => {
  assert.equal(crewMood(row), 'idle')
})

test('crewMood: plain rows and old-week caches are always idle', () => {
  assert.equal(crewMood({ ...row, plain: true, tag: 'PR', goalMet: true }), 'idle')
  assert.equal(crewMood({ ...row, showCounts: false, tag: 'NEW', goalMet: true }), 'idle')
})

test('crewMood: never sleepy, whatever the input', () => {
  for (const tag of [null, 'PR', 'BACK AT IT', 'ON FIRE', 'NEW'] as const) {
    for (const goalMet of [true, false]) {
      assert.notEqual(crewMood({ ...row, tag, goalMet }), 'sleepy')
    }
  }
})

test('summaryMood: closed week or 0 sets is idle without a cheer', () => {
  const quiet = { face: 'idle', cheer: false, recordBeat: false }
  assert.deepEqual(summaryMood({ closed: true, sets: 5, hasRecords: true }), quiet)
  assert.deepEqual(summaryMood({ closed: false, sets: 0, hasRecords: false }), quiet)
})

test('summaryMood: cheers happy, with a wow beat on records', () => {
  assert.deepEqual(summaryMood({ closed: false, sets: 4, hasRecords: false }), { face: 'happy', cheer: true, recordBeat: false })
  assert.deepEqual(summaryMood({ closed: false, sets: 4, hasRecords: true }), { face: 'happy', cheer: true, recordBeat: true })
})

test('glance poses look clearly up or down and stay round and level', () => {
  const up = expressionOf('glanceUp').p
  const down = expressionOf('glanceDown').p
  const ident = expressionOf('idle').p
  assert.ok(up.edy <= -4 && down.edy >= 4)
  for (const pose of [up, down]) {
    // No tilt or convergence change: a look, not a feeling (never sad, never sleepy)
    assert.equal(pose.tilt, ident.tilt)
    assert.equal(pose.edx, ident.edx)
    assert.ok(pose.esy >= ident.esy)
  }
})

test('sleepy keeps level bars (tilt 0), the lidded read', () => {
  assert.equal(expressionOf('sleepy').p.tilt, 0)
})

test('every pose has an expression', () => {
  for (const pose of POSES) assert.ok(expressionOf(pose))
})
