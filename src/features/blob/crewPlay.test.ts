// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { axisOf, createCrewPlay, pickPair, rollDelayMs, type ActiveScene, type CrewPlayController, type PairCandidate, type PlayBlob } from './crewPlay.ts'

const TIMING = { firstDelay: [4, 8], gap: [8, 20], quietAfterInput: 2 } as const

// ---------- pure rules ----------

const SIZE = 40
/** A blob of a one-column list: below its predecessor, same x. */
const stacked = (list: string, running: boolean, index: number): PairCandidate => ({ list, running, x: 100, y: index * 80, size: SIZE })
/** A blob at a grid cell (row, column), 80 px apart. */
const cell = (list: string, running: boolean, row: number, col: number): PairCandidate => ({ list, running, x: col * 80, y: row * 80, size: SIZE })
/** The previous rule (1.5.0): DOM neighbours in the same list. Kept here to prove the new rule is compact-neutral (spec 15 R0.6). */
function legacyPickPair(blobs: readonly { list: string; running: boolean }[], random: () => number): [number, number] | null {
  const partner = (i: number, j: number): boolean => blobs[j] !== undefined && blobs[j].running && blobs[j].list === blobs[i].list
  const eligible: number[] = []
  blobs.forEach((blob, i) => {
    if (blob.running && (partner(i, i - 1) || partner(i, i + 1))) eligible.push(i)
  })
  if (eligible.length === 0) return null
  const i = eligible[Math.floor(random() * eligible.length)]
  const options = [i - 1, i + 1].filter((j) => partner(i, j))
  const j = options.length === 1 ? options[0] : options[random() < 0.5 ? 0 : 1]
  return [i, j]
}
/** A seeded stream, so old and new rule read the same numbers. */
function stream(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

test('pickPair: needs two running blobs in the same list', () => {
  assert.equal(pickPair([stacked('rows', true, 0)], () => 0), null)
  const across = [stacked('rows', true, 0), stacked('private', true, 1)]
  assert.equal(pickPair(across, () => 0), null, 'neighbours across lists never pair')
  const gapped = [stacked('rows', true, 0), stacked('rows', false, 1), stacked('rows', true, 2)]
  assert.equal(pickPair(gapped, () => 0), null, 'a paused blob in between breaks the neighbourhood')
})

test('pickPair: picks a neighbour, previous or next by coin flip', () => {
  const rows = [0, 1, 2].map((i) => stacked('rows', true, i))
  const rolls = (values: number[]) => () => values.shift() ?? 0
  // 0.5 picks the middle blob of three; then the coin decides: below 0.5 the previous one, else the next
  assert.deepEqual(pickPair(rows, rolls([0.5, 0.2])), [1, 0])
  assert.deepEqual(pickPair(rows, rolls([0.5, 0.7])), [1, 2])
})

test('pickPair: loners are never chosen, an edge blob has one neighbour', () => {
  const list = [stacked('a', true, 0), stacked('b', true, 1), stacked('b', true, 2)]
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
    measure: (blob) => ({ x: 0, y: index(blob) * 50, size: SIZE }),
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

// ---------- neighbours by position (spec 15 §5.4.2) ----------

test('(a) one column and one line pick the same pair as the old rule, with the same random stream', () => {
  const layouts: Record<string, (running: boolean[]) => PairCandidate[]> = {
    // phone rows: one column, 80 px apart
    column: (running) => running.map((r, i) => stacked('rows', r, i)),
    // the "Also in the crew" line: 24 px blobs overlapping by 4 px, one row
    line: (running) => running.map((r, i) => ({ list: 'private', running: r, x: i * 20, y: 500, size: 24 })),
    // two lists in one column (rows, then the break group), like Crew on a phone
    twoLists: (running) => running.map((r, i) => stacked(i < 3 ? 'rows' : 'break', r, i)),
  }
  for (const [name, layout] of Object.entries(layouts)) {
    for (let seed = 1; seed <= 200; seed++) {
      const pattern = stream(seed * 7919)
      const count = 1 + Math.floor(pattern() * 9)
      const running = Array.from({ length: count }, () => pattern() > 0.25)
      const oldRandom = stream(seed)
      const newRandom = stream(seed)
      const expected = legacyPickPair(layout(running), oldRandom)
      assert.deepEqual(pickPair(layout(running), newRandom), expected, name + ' seed ' + seed)
      // and both consumed the same number of random values
      assert.equal(newRandom(), oldRandom(), name + ' seed ' + seed + ': random stream')
    }
  }
})

test('(b) a 2 x 3 grid never yields a diagonal pair, and yields both row and column pairs', () => {
  const grid = [0, 1].flatMap((row) => [0, 1, 2].map((col) => cell('rows', true, row, col)))
  const at = (i: number) => ({ row: Math.floor(i / 3), col: i % 3 })
  const seen = new Set<string>()
  for (let seed = 1; seed <= 400; seed++) {
    const pair = pickPair(grid, stream(seed))
    assert.ok(pair)
    const a = at(pair[0])
    const b = at(pair[1])
    const sameRow = a.row === b.row
    const sameColumn = a.col === b.col
    assert.ok(sameRow !== sameColumn, 'diagonal pair ' + pair.join('-') + ' for seed ' + seed)
    if (sameRow) assert.equal(Math.abs(a.col - b.col), 1, 'row neighbours touch')
    seen.add(sameRow ? 'row' : 'column')
  }
  assert.deepEqual([...seen].sort(), ['column', 'row'])
})

test('(b) the end of one row and the start of the next never pair', () => {
  // Only the last blob of row 0 (col 2) and the first of row 1 (col 0) run: they are far apart and diagonal
  const grid = [0, 1].flatMap((row) => [0, 1, 2].map((col) => cell('rows', false, row, col)))
  grid[2].running = true
  grid[3].running = true
  assert.equal(pickPair(grid, () => 0), null)
})

test('(b) an odd last row: the lone blob pairs only with the one above it', () => {
  const grid = [cell('rows', true, 0, 0), cell('rows', true, 0, 1), cell('rows', true, 1, 0)]
  for (let seed = 1; seed <= 100; seed++) {
    const pair = pickPair(grid, stream(seed))!
    assert.notDeepEqual([...pair].sort(), [1, 2], 'blobs (0,1) and (1,0) are diagonal')
  }
})

test('(c) a paused blob between two running blobs blocks the pair, in a row and in a column', () => {
  const row = [cell('rows', true, 0, 0), cell('rows', false, 0, 1), cell('rows', true, 0, 2)]
  assert.equal(pickPair(row, () => 0), null)
  const column = [cell('rows', true, 0, 0), cell('rows', false, 1, 0), cell('rows', true, 2, 0)]
  assert.equal(pickPair(column, () => 0), null)
})

test('pairs never cross lists even when the blobs line up', () => {
  const blobs = [cell('rows', true, 0, 0), cell('private', true, 0, 1), cell('private', true, 1, 3)]
  assert.equal(pickPair(blobs, () => 0), null)
})

test('a blob with a row and a column partner picks among them with one extra random value', () => {
  // Blob 0 at (0,0) has a neighbour to the right (1) and one below (2)
  const grid = [cell('rows', true, 0, 0), cell('rows', true, 0, 1), cell('rows', true, 1, 0)]
  const rolls = (values: number[]) => () => values.shift() ?? 0
  assert.deepEqual(pickPair(grid, rolls([0, 0.2])), [0, 1])
  assert.deepEqual(pickPair(grid, rolls([0, 0.7])), [0, 2])
})
