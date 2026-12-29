// Run with `npm test`. Contract P1-P8 of spec 19 §2.3.2 with fake pointer events.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHorizontalSwipe, type SwipeEnd, type SwipePointerEvent } from './horizontalSwipe.ts'

// The core only reads window.innerWidth (edge zone)
;(globalThis as unknown as { window: { innerWidth: number } }).window = { innerWidth: 390 }

function pointer(x: number, y: number, t: number, extra: Partial<SwipePointerEvent> = {}): SwipePointerEvent {
  return { pointerId: 1, isPrimary: true, pointerType: 'touch', clientX: x, clientY: y, timeStamp: t, target: null, ...extra }
}

function setup(enabled = true, ignoreSelector?: string) {
  const log: string[] = []
  const ends: SwipeEnd[] = []
  let lock: number | null = null
  const core = createHorizontalSwipe({
    enabled: () => enabled,
    ignoreSelector,
    onPress: () => log.push('press'),
    onStart: (dx) => {
      lock = dx
      log.push('start')
    },
    onMove: (dx) => log.push(`move:${dx}`),
    onEnd: (end) => {
      ends.push(end)
      log.push('end')
    },
    onAbandon: () => log.push('abandon'),
  })
  return { core, log, ends, lock: () => lock }
}

test('P1: a new primary touch recovers from a lost pointerup', () => {
  const { core, log } = setup()
  core.pointerDown(pointer(100, 300, 0))
  core.pointerMove(pointer(140, 300, 16))
  assert.equal(core.dragging, true)
  core.pointerDown(pointer(200, 300, 1000)) // no pointerup came
  assert.equal(core.dragging, false)
  core.pointerMove(pointer(240, 300, 1016))
  assert.equal(core.dragging, true)
  assert.equal(log.filter((l) => l === 'press').length, 2)
})

test('P2: a second finger cancels an undecided swipe and is ignored while dragging', () => {
  const undecided = setup()
  undecided.core.pointerDown(pointer(100, 300, 0))
  undecided.core.pointerDown(pointer(200, 300, 5, { pointerId: 2, isPrimary: false }))
  undecided.core.pointerMove(pointer(160, 300, 16))
  assert.equal(undecided.core.dragging, false)
  undecided.core.pointerUp(pointer(160, 300, 32))
  assert.deepEqual(undecided.log, ['press', 'abandon'])

  const dragging = setup()
  dragging.core.pointerDown(pointer(100, 300, 0))
  dragging.core.pointerMove(pointer(140, 300, 16))
  dragging.core.pointerDown(pointer(200, 300, 20, { pointerId: 2, isPrimary: false }))
  dragging.core.pointerMove(pointer(300, 300, 24, { pointerId: 2, isPrimary: false }))
  assert.equal(dragging.core.dragging, true)
  assert.equal(dragging.log.filter((l) => l.startsWith('move')).length, 1)
})

test('P3 and P4: mouse and a disabled core never start', () => {
  const mouse = setup()
  mouse.core.pointerDown(pointer(100, 300, 0, { pointerType: 'mouse' }))
  mouse.core.pointerMove(pointer(200, 300, 16, { pointerType: 'mouse' }))
  assert.deepEqual(mouse.log, [])
  const off = setup(false)
  off.core.pointerDown(pointer(100, 300, 0))
  off.core.pointerMove(pointer(200, 300, 16))
  assert.deepEqual(off.log, [])
})

test('P5: the edge zone and the ignore selector ignore the touch until lift', () => {
  const edge = setup()
  edge.core.pointerDown(pointer(10, 300, 0))
  edge.core.pointerMove(pointer(80, 300, 16))
  assert.equal(edge.core.dragging, false)
  edge.core.pointerUp(pointer(80, 300, 32))
  assert.deepEqual(edge.log, ['abandon'])

  const target = { closest: (selector: string) => (selector === 'input' ? {} : null) } as unknown as EventTarget
  const sel = setup(true, 'input')
  sel.core.pointerDown(pointer(100, 300, 0, { target }))
  sel.core.pointerMove(pointer(180, 300, 16))
  assert.equal(sel.core.dragging, false)
  sel.core.pointerUp(pointer(180, 300, 32))
  assert.deepEqual(sel.log, ['abandon'])
})

test('P6: axis lock after AXIS_LOCK_PX within the angle; lockDx is the dx at the lock', () => {
  const horizontal = setup()
  horizontal.core.pointerDown(pointer(100, 300, 0))
  horizontal.core.pointerMove(pointer(105, 300, 8)) // under the threshold
  assert.equal(horizontal.core.dragging, false)
  horizontal.core.pointerMove(pointer(114, 302, 16))
  assert.equal(horizontal.core.dragging, true)
  assert.equal(horizontal.lock(), 14)
  assert.deepEqual(horizontal.log, ['press', 'start', 'move:14'])

  const vertical = setup()
  vertical.core.pointerDown(pointer(100, 300, 0))
  vertical.core.pointerMove(pointer(105, 330, 16))
  assert.deepEqual(vertical.log, ['press', 'abandon']) // abandoned at once
  vertical.core.pointerMove(pointer(300, 330, 32))
  assert.equal(vertical.core.dragging, false) // the axis never changes mid-gesture
})

test('P7: velocity comes from the tracker, a cancel gives 0', () => {
  const fast = setup()
  fast.core.pointerDown(pointer(200, 300, 0))
  fast.core.pointerMove(pointer(170, 300, 20))
  fast.core.pointerMove(pointer(140, 300, 40))
  fast.core.pointerUp(pointer(110, 300, 60))
  assert.equal(fast.ends.length, 1)
  assert.equal(fast.ends[0].dx, -90)
  assert.equal(Math.round(fast.ends[0].velocity), -1500) // 90 px in 60 ms, leftwards
  assert.equal(fast.ends[0].cancelled, false)

  const cancelled = setup()
  cancelled.core.pointerDown(pointer(200, 300, 0))
  cancelled.core.pointerMove(pointer(150, 300, 20))
  cancelled.core.pointerCancel(pointer(150, 300, 40))
  assert.equal(cancelled.ends[0].velocity, 0)
  assert.equal(cancelled.ends[0].cancelled, true)
})

test('P8: lifting a touch that never dragged abandons it', () => {
  const { core, log, ends } = setup()
  core.pointerDown(pointer(100, 300, 0))
  core.pointerUp(pointer(100, 300, 50))
  assert.deepEqual(log, ['press', 'abandon'])
  assert.equal(ends.length, 0)
})

test('cancel() during a drag: no onEnd, onAbandon at lift; dragging only between lock and end', () => {
  const { core, log, ends } = setup()
  assert.equal(core.dragging, false)
  core.pointerDown(pointer(100, 300, 0))
  assert.equal(core.dragging, false)
  core.pointerMove(pointer(140, 300, 16))
  assert.equal(core.dragging, true)
  core.cancel()
  assert.equal(core.dragging, false)
  core.pointerMove(pointer(200, 300, 32))
  core.pointerUp(pointer(200, 300, 48))
  assert.equal(ends.length, 0)
  assert.deepEqual(log, ['press', 'start', 'move:40', 'abandon'])

  const done = setup()
  done.core.pointerDown(pointer(100, 300, 0))
  done.core.pointerMove(pointer(140, 300, 16))
  done.core.pointerUp(pointer(140, 300, 32))
  assert.equal(done.core.dragging, false)
})
