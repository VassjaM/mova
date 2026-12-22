// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { axisOf, createCrewPlay, pickPair, rollDelayMs, type ActiveScene, type CrewPlayController, type PlayBlob } from './crewPlay.ts'

const TIMING = { firstDelay: [4, 8], gap: [8, 20], quietAfterInput: 2 } as const

// ---------- pure rules ----------

test('pickPair: needs two running blobs in the same list', () => {
  assert.equal(pickPair([{ list: 'rows', running: true }], () => 0), null)
  const across = [
    { list: 'rows', running: true },
    { list: 'private', running: true },
  ]
  assert.equal(pickPair(across, () => 0), null, 'neighbours across lists never pair')
  const gapped = [
    { list: 'rows', running: true },
    { list: 'rows', running: false },
    { list: 'rows', running: true },
  ]
  assert.equal(pickPair(gapped, () => 0), null, 'a paused blob in between breaks the neighbourhood')
})

test('pickPair: picks a neighbour, previous or next by coin flip', () => {
  const rows = [0, 1, 2].map(() => ({ list: 'rows', running: true }))
  const rolls = (values: number[]) => () => values.shift() ?? 0
  // 0.5 picks the middle blob of three; then the coin decides: below 0.5 the previous one, else the next
  assert.deepEqual(pickPair(rows, rolls([0.5, 0.2])), [1, 0])
  assert.deepEqual(pickPair(rows, rolls([0.5, 0.7])), [1, 2])
})

test('pickPair: loners are never chosen, an edge blob has one neighbour', () => {
  const list = [
    { list: 'a', running: true },
    { list: 'b', running: true },
    { list: 'b', running: true },
  ]
  assert.deepEqual(pickPair(list, () => 0), [1, 2])
  assert.deepEqual(pickPair(list, () => 0.99), [2, 1])
})

test('axisOf: more above each other is vertical, more side by side is horizontal', () => {
  assert.equal(axisOf({ x: 10, y: 0 }, { x: 12, y: 60 }), 'vertical')
  assert.equal(axisOf({ x: 10, y: 0 }, { x: 30, y: 2 }), 'horizontal')
})

test('rollDelayMs stays inside the range', () => {
  assert.equal(rollDelayMs([4, 8], () => 0), 4000)
  assert.equal(rollDelayMs([8, 20], () => 1), 20000)
  assert.equal(rollDelayMs([8, 20], () => 0.5), 14000)
})

// ---------- scheduler with injected time, random, timers and builders ----------

type FakeBlob = PlayBlob & { running: boolean }

interface Harness {
  play: CrewPlayController
  blobs: FakeBlob[]
  unregister: (index: number) => void
  /** Runs the timers that fall inside the next `ms`. */
  advance: (ms: number) => void
  started: { kind: string; a: number; b: number; axis: string; reactor: string }[]
  cancelled: () => number
  finishScene: () => void
  hops: number[]
  input: () => void
  pending: () => number
}

function setup(lists: string[], random: () => number = () => 0): Harness {
  let time = 0
  let nextId = 1
  const timers = new Map<number, { at: number; fn: () => void }>()
  const index = (blob: { body: HTMLElement }) => (blob.body as unknown as { index: number }).index
  const blobs: FakeBlob[] = lists.map((list, i) => ({
    list,
    running: true,
    body: { index: i } as unknown as HTMLElement,
    setPose: () => {},
    isRunning() {
      return this.running
    },
  }))
  const started: Harness['started'] = []
  let cancelled = 0
  let done: (() => void) | null = null
  const hops: number[] = []
  let inputHandler: (() => void) | null = null
  const play = createCrewPlay({
    timing: TIMING,
    random,
    now: () => time,
    setTimer: (fn, ms) => {
      const id = nextId++
      timers.set(id, { at: time + ms, fn })
      return id
    },
    clearTimer: (id) => void timers.delete(id as number),
    compare: (a, b) => index(a) - index(b),
    // The blobs sit in a column, 50 px apart
    measure: (blob) => ({ x: 0, y: index(blob) * 50 }),
    pickKind: () => 'wink',
    buildScene: (kind, a, b, axis, reactor) => {
      started.push({ kind, a: index(a), b: index(b), axis, reactor })
      const scene: ActiveScene = { cancel: () => void (cancelled += 1), onDone: (cb) => void (done = cb) }
      return scene
    },
    buildHop: (list) => {
      hops.push(list.length)
      return { cancel: () => void (cancelled += 1), onDone: () => {} }
    },
    listenInput: (onInput) => {
      inputHandler = onInput
      return () => void (inputHandler = null)
    },
  })
  const removers = blobs.map((b) => play.register(b))
  play.attach()
  return {
    play,
    blobs,
    unregister: (i) => removers[i](),
    advance(ms) {
      const end = time + ms
      for (;;) {
        const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((x, y) => x[1].at - y[1].at)[0]
        if (!next) break
        timers.delete(next[0])
        time = next[1].at
        next[1].fn()
      }
      time = end
    },
    started,
    cancelled: () => cancelled,
    finishScene: () => {
      const cb = done
      done = null
      cb?.()
    },
    hops,
    input: () => inputHandler?.(),
    pending: () => timers.size,
  }
}

test('scheduler: nothing is scheduled with fewer than two running blobs', () => {
  const h = setup(['rows', 'rows'])
  h.blobs[1].running = false
  h.play.changed()
  assert.equal(h.pending(), 0)
  h.advance(60_000)
  assert.equal(h.started.length, 0)
})

test('scheduler: the first scene comes after firstDelay (4-8 s), not before', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.advance(3999)
  assert.equal(h.started.length, 0)
  h.advance(2)
  assert.equal(h.started.length, 1)
  // The upper blob (smaller y) is a
  assert.deepEqual([h.started[0].a, h.started[0].b, h.started[0].axis], [0, 1, 'vertical'])
})

test('scheduler: one scene at a time, the next one a gap (8-20 s) after the last ended', () => {
  const h = setup(['rows', 'rows', 'rows'], () => 0)
  h.advance(4000)
  assert.equal(h.started.length, 1)
  h.advance(60_000)
  assert.equal(h.started.length, 1, 'still playing: nothing else starts')
  h.finishScene()
  h.advance(7999)
  assert.equal(h.started.length, 1)
  h.advance(2)
  assert.equal(h.started.length, 2)
})

test('scheduler: a scene is skipped and the gap re-rolled when input was less than 2 s ago', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.advance(3500)
  h.input()
  h.advance(600) // the timer fires at 4 s, only 0.6 s after the input
  assert.equal(h.started.length, 0)
  h.advance(8000)
  assert.equal(h.started.length, 1, 'plays after the re-rolled gap')
})

test('scheduler: input cancels the scene that is playing and a gap follows', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.advance(4000)
  assert.equal(h.started.length, 1)
  h.input()
  assert.equal(h.cancelled(), 1)
  h.advance(7000)
  assert.equal(h.started.length, 1)
  h.advance(2000)
  assert.equal(h.started.length, 2)
})

test('scheduler: a participant that pauses cancels the scene, and the wait restarts with firstDelay', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.advance(4000)
  h.blobs[0].running = false
  h.play.changed()
  assert.equal(h.cancelled(), 1)
  h.advance(60_000)
  assert.equal(h.started.length, 1, 'below two running blobs nothing starts')
  h.blobs[0].running = true
  h.play.changed()
  h.advance(4001)
  assert.equal(h.started.length, 2)
})

test('scheduler: a blob that unmounts ends its scene', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.advance(4000)
  h.unregister(1)
  assert.equal(h.cancelled(), 1)
})

test('scheduler: pairs stay inside one list', () => {
  const lists = ['rows', 'rows', 'private', 'private']
  for (const roll of [0, 0.3, 0.6, 0.99]) {
    const h = setup(lists, () => roll)
    h.advance(8000)
    assert.equal(h.started.length, 1)
    assert.equal(lists[h.started[0].a], lists[h.started[0].b])
  }
})

test('scheduler: behaves the same whatever the lists are called (no branching on member type)', () => {
  const run = (list: string) => {
    const h = setup([list, list, list], () => 0.3)
    h.advance(100_000)
    h.finishScene()
    h.advance(100_000)
    return h.started.map((s) => `${s.kind}:${s.a}-${s.b}:${s.axis}:${s.reactor}`)
  }
  const first = run('rows')
  for (const name of ['break', 'private', 'names', 'anything']) assert.deepEqual(run(name), first)
})

test('scheduler: the crew hop cancels a scene and hops only the running blobs', () => {
  const h = setup(['rows', 'rows', 'rows'], () => 0)
  h.blobs[2].running = false
  h.advance(4000)
  assert.equal(h.started.length, 1)
  h.play.hop()
  assert.equal(h.cancelled(), 1, 'the running scene is cancelled first')
  assert.deepEqual(h.hops, [2])
})

test('scheduler: detach stops timers and scenes, attach works again (strict mode)', () => {
  const h = setup(['rows', 'rows'], () => 0)
  h.play.detach()
  assert.equal(h.pending(), 0)
  h.advance(60_000)
  assert.equal(h.started.length, 0)
  h.play.attach()
  h.advance(4001)
  assert.equal(h.started.length, 1)
})
