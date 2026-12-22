// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRemeasureGate, type GateClock } from './remeasure.ts'

/** A manual clock: time only moves when the test says so, timers fire in order. */
function fakeClock() {
  let time = 1000
  let nextId = 1
  const timers = new Map<number, { at: number; fn: () => void }>()
  const clock: GateClock = {
    now: () => time,
    setTimer: (fn, ms) => {
      const id = nextId++
      timers.set(id, { at: time + ms, fn })
      return id
    },
    clearTimer: (id) => void timers.delete(id as number),
  }
  const advance = (ms: number) => {
    const end = time + ms
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!due) break
      timers.delete(due[0])
      time = due[1].at
      due[1].fn()
    }
    time = end
  }
  return { clock, advance, pending: () => timers.size }
}

test('the first poke runs at once', () => {
  const { clock } = fakeClock()
  let runs = 0
  createRemeasureGate(() => runs++, 400, clock).poke()
  assert.equal(runs, 1)
})

test('pokes inside the interval run once, at the end of it', () => {
  const { clock, advance } = fakeClock()
  let runs = 0
  const gate = createRemeasureGate(() => runs++, 400, clock)
  gate.poke()
  advance(100)
  for (let i = 0; i < 20; i++) {
    gate.poke()
    advance(10)
  }
  assert.equal(runs, 1) // still inside the first interval
  advance(100)
  assert.equal(runs, 2) // the single trailing run (at 400 ms)
  advance(2000)
  assert.equal(runs, 2) // no poke, no run
})

test('after a quiet spell the next poke runs at once again', () => {
  const { clock, advance } = fakeClock()
  let runs = 0
  const gate = createRemeasureGate(() => runs++, 400, clock)
  gate.poke()
  advance(1000)
  gate.poke()
  assert.equal(runs, 2)
})

test('never more than one run per interval while the pointer keeps moving', () => {
  const { clock, advance } = fakeClock()
  const at: number[] = []
  const gate = createRemeasureGate(() => at.push(clock.now()), 400, clock)
  for (let i = 0; i < 300; i++) {
    gate.poke()
    advance(16)
  }
  advance(1000)
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 400)
})

test('cancel drops the booked trailing run', () => {
  const { clock, advance, pending } = fakeClock()
  let runs = 0
  const gate = createRemeasureGate(() => runs++, 400, clock)
  gate.poke()
  advance(50)
  gate.poke()
  assert.equal(pending(), 1)
  gate.cancel()
  assert.equal(pending(), 0)
  advance(2000)
  assert.equal(runs, 1)
})
