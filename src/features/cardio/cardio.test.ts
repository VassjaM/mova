// Run with `npm test` (node's built-in runner, no extra dependency).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toKind } from '../exercises/kind.ts'
import {
  describeIntensity,
  describeTime,
  formatDistance,
  formatEntryTime,
  formatIntensity,
  formatPace,
  formatSpeed,
  formatTotalTime,
} from './format.ts'
import { indoorTag } from './indoor.ts'
import { isImplausiblyFast, paceSeconds, speedKmh } from './pace.ts'
import { digitsOverLimit, digitsToSeconds, displayDigits, secondsToDigits } from '../../lib/timeInput.ts'

test('toKind maps cardio and keeps weighted as the fallback (F3)', () => {
  assert.equal(toKind('cardio'), 'cardio')
  assert.equal(toKind('timed'), 'timed')
  assert.equal(toKind('bodyweight'), 'bodyweight')
  assert.equal(toKind('weighted'), 'weighted')
  assert.equal(toKind('something-new'), 'weighted')
})

test('pace and speed formulas (spec 12 §4.2)', () => {
  // 28:30 over 5.2 km
  assert.equal(formatPace(1710, 5200, 'km_pace'), '5:29 /km')
  assert.equal(formatSpeed(3600, 28_400), '28.4 km/h')
  // 1500 m in 32:10 -> 2:09 per 100 m; 2000 m in 13:20 -> 3:20 per 500 m; 2000 m in 8:00 -> 2:00 per 500 m
  assert.equal(formatPace(1930, 1500, 'm_pace100'), '2:09 /100 m')
  assert.equal(formatPace(480, 2000, 'm_pace500'), '2:00 /500 m')
  assert.equal(formatPace(1000, 1000, 'time'), null)
  assert.equal(paceSeconds('km_pace', 0, 1000), null)
  assert.equal(speedKmh(3600, 1000), 1)
})

test('derived line only with a distance', () => {
  assert.equal(formatIntensity(1710, null, 'km_pace'), null)
  assert.equal(formatIntensity(1710, 5200, 'km_pace'), '5:29 /km')
  assert.equal(formatIntensity(3600, 28_400, 'km_speed'), '28.4 km/h')
  assert.equal(describeIntensity(1710, 5200, 'km_pace'), 'Pace 5 minutes 29 seconds per kilometre')
})

test('distance formats', () => {
  assert.equal(formatDistance(5200, 'km_pace'), '5.20 km')
  assert.equal(formatDistance(112_500, 'km_pace'), '112.5 km')
  assert.equal(formatDistance(24_600, 'km_pace', 'total'), '24.6 km')
  assert.equal(formatDistance(1_204_000, 'km_pace', 'total'), '1 204 km')
  assert.equal(formatDistance(1500, 'm_pace100'), '1500 m')
  assert.equal(formatDistance(12_400, 'm_pace500'), '12 400 m')
})

test('time formats', () => {
  assert.equal(formatEntryTime(1710), '28:30')
  assert.equal(formatEntryTime(3900), '1:05:00')
  assert.equal(formatTotalTime(52 * 60), '52 MIN')
  assert.equal(formatTotalTime(185 * 60), '3:05 H')
  assert.equal(formatTotalTime(185 * 60, true), '3:05 h')
  assert.equal(describeTime(1710), '28 minutes 30 seconds')
  assert.equal(describeTime(3900), '1 hour 5 minutes')
})

test('time typing fills digits from the right (spec 12 §6.2.3)', () => {
  assert.equal(digitsToSeconds('2830'), 1710)
  assert.equal(digitsToSeconds('10500'), 3900)
  assert.equal(digitsToSeconds('283'), 203) // 2:83 normalises to 3:23
  assert.equal(digitsToSeconds('2'), 2)
  assert.equal(displayDigits('2'), '0:02')
  assert.equal(displayDigits('28'), '0:28')
  assert.equal(displayDigits('283'), '2:83')
  assert.equal(displayDigits('2830'), '28:30')
  assert.equal(displayDigits('10500'), '1:05:00')
  assert.equal(secondsToDigits(1710), '2830')
  assert.equal(secondsToDigits(3900), '10500')
  assert.equal(secondsToDigits(0), '')
  assert.equal(digitsToSeconds('999999'), 86_400) // clamped to 24 h
  assert.equal(digitsOverLimit('999999'), true)
  assert.equal(digitsOverLimit('2830'), false)
})

test('plausibility limits per activity', () => {
  assert.equal(isImplausiblyFast('running', 1710, 52_000), true) // 52 km in 28 min
  assert.equal(isImplausiblyFast('running', 1710, 5200), false)
  assert.equal(isImplausiblyFast(null, 1, 100_000), false) // own activities have no limit
})

test('indoor tag shows only the non-default side', () => {
  assert.equal(indoorTag('treadmill', true), 'treadmill')
  assert.equal(indoorTag('treadmill', false), null)
  assert.equal(indoorTag('indoor_bike', true), 'indoor')
  assert.equal(indoorTag('pool', false), 'open water')
  assert.equal(indoorTag('pool', true), null)
  assert.equal(indoorTag(null, true), null)
})
