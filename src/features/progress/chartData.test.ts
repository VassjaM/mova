// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recordPointId, type ChartPoint } from './chartData.ts'

const point = (id: string, y: number, x = '2026-01-01'): ChartPoint => ({ id, y, x })

test('recordPointId: no points gives no record', () => {
  assert.equal(recordPointId([], 'strength', 'w1'), null)
})

test('recordPointId: the only point is the first row (baseline)', () => {
  assert.equal(recordPointId([point('w1', 50)], 'strength', 'w1'), null)
})

test('recordPointId: the only point is not the first row (R07-N3 case)', () => {
  assert.equal(recordPointId([point('w2', 50)], 'strength', 'w1'), 'w2')
})

test('recordPointId: best equals the first row gives no record', () => {
  const points = [point('w1', 60), point('w2', 50), point('w3', 55)]
  assert.equal(recordPointId(points, 'strength', 'w1'), null)
})

test('recordPointId: a tie keeps the earliest', () => {
  const points = [point('w1', 40), point('w2', 60), point('w3', 60)]
  assert.equal(recordPointId(points, 'strength', 'w1'), 'w2')
})

test('recordPointId: volume, pace and speed are never gold', () => {
  const points = [point('w1', 40), point('w2', 60)]
  for (const metric of ['volume', 'pace', 'speed'] as const) {
    assert.equal(recordPointId(points, metric, 'w1'), null)
  }
})

test('recordPointId: the best is later than the first point', () => {
  const points = [point('w1', 40), point('w2', 45), point('w3', 70), point('w4', 65)]
  assert.equal(recordPointId(points, 'strength', 'w1'), 'w3')
})
