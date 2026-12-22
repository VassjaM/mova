// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMoment, isMomentMood, restingFace } from './moment.ts'

const TIMING = { first: [1, 3], gap: [6, 14], hold: 1.6 } as const

function setup(random: () => number) {
  let time = 0
  let nextId = 1
  const timers = new Map<number, { at: number; fn: () => void }>()
  const log: { at: number; showing: boolean }[] = []
  const moment = createMoment(TIMING, (showing) => log.push({ at: time, showing }), {
    random,
    setTimer: (fn, ms) => {
      const id = nextId++
      timers.set(id, { at: time + ms, fn })
      return id
    },
    clearTimer: (id) => void timers.delete(id as number),
  })
  const advance = (ms: number) => {
    const end = time + ms
    for (;;) {
      const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!next) break
      timers.delete(next[0])
      time = next[1].at
      next[1].fn()
    }
    time = end
  }
  return { moment, advance, log, pending: () => timers.size }
}

test('happy and wink rest on idle; sleepy and wow are held as they are', () => {
  assert.equal(restingFace('happy'), 'idle')
  assert.equal(restingFace('wink'), 'idle')
  assert.equal(restingFace('sleepy'), 'sleepy')
  assert.equal(restingFace('wow'), 'wow')
  assert.equal(restingFace('idle'), 'idle')
  assert.equal(isMomentMood('happy') && isMomentMood('wink') && !isMomentMood('sleepy') && !isMomentMood('wow'), true)
})

test('first moment after 1-3 s, held 1.6 s, then one every 6-14 s', () => {
  const h = setup(() => 0)
  h.moment.start()
  h.advance(999)
  assert.equal(h.log.length, 0)
  h.advance(2)
  assert.deepEqual(h.log, [{ at: 1000, showing: true }])
  h.advance(1600)
  assert.deepEqual(h.log[1], { at: 2600, showing: false })
  h.advance(5998)
  assert.equal(h.log.length, 2)
  h.advance(2)
  assert.deepEqual(h.log[2], { at: 8600, showing: true })
})

test('waits stay inside the ranges for any random value', () => {
  for (const roll of [0, 0.5, 0.999]) {
    const h = setup(() => roll)
    h.moment.start()
    h.advance(3001)
    assert.equal(h.log[0].showing, true)
    assert.ok(h.log[0].at >= 1000 && h.log[0].at <= 3000)
  }
})

test('stop clears the timer and ends a moment that is showing', () => {
  const h = setup(() => 0)
  h.moment.start()
  h.advance(1100)
  h.moment.stop()
  assert.equal(h.pending(), 0)
  assert.equal(h.log[h.log.length - 1].showing, false)
  h.advance(60_000)
  assert.equal(h.log.length, 2)
})

test('start again begins with the first wait', () => {
  const h = setup(() => 0)
  h.moment.start()
  h.advance(5000)
  h.moment.stop()
  h.moment.start()
  const before = h.log.length
  h.advance(999)
  assert.equal(h.log.length, before)
  h.advance(2)
  assert.equal(h.log[h.log.length - 1].showing, true)
})

test('each blob draws its own timing', () => {
  const a = setup(() => 0.1)
  const b = setup(() => 0.9)
  a.moment.start()
  b.moment.start()
  a.advance(3000)
  b.advance(3000)
  assert.notEqual(a.log[0].at, b.log[0].at)
})
