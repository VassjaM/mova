/** Wrapped editions, newer stats and the 2027 story (spec 21 §9). Run with `npm test`. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { CHAPTER_OF_SLIDE, chapterOf } from './chapters.ts'
import { editionYearFor } from './engine/editions.ts'
import { formatValue } from './engine/format.ts'
import { parseStats, withoutBadOptional, type WrappedStats } from './engine/stats.ts'
import { buildStory } from './engine/story.ts'
import { lintConfig, parseConfig, parseFixtures, parseThemes } from './engine/validate.ts'

const WRAPPED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'wrapped')
const json = (file: string): unknown => JSON.parse(readFileSync(path.join(WRAPPED, file), 'utf8'))

const old = parseConfig(json('slides.json'))
const next = parseConfig(json('editions/2027/slides.json'))
const themes = parseThemes(json('editions/2027/themes.json'))
const personas = parseFixtures(json('fixtures.json'))

const statsOf = (id: string): WrappedStats => personas.fixtures.find((f) => f.id === id)!.stats
const story = (id: string, seed = 'a', stats = statsOf(id)) =>
  buildStory(next.config, themes.themes, { ...stats, year: 2027 }, seed, { name: 'Test' })
const slideIds = (id: string, seed = 'a') => story(id, seed).slides.map((s) => s.id)

/** The answer shape before the 1300 migration: none of the newer keys. */
function withoutNewKeys(stats: WrappedStats): WrappedStats {
  const keys = ['totalCardioSec', 'cardioSessions', 'monthlyCardioMin', 'strongestCardioMonth', 'cardioActivities', 'topCardioDistance', 'longestCardio', 'favoriteStrength', 'topStrength']
  const entries = Object.entries(stats).filter(([key]) => !keys.includes(key))
  const crew = stats.crew && { members: stats.crew.members, workouts: stats.crew.workouts, liftedKg: stats.crew.liftedKg }
  return { ...(Object.fromEntries(entries) as unknown as WrappedStats), crew }
}

test('the edition follows the reviewed year', () => {
  assert.equal(editionYearFor(2025), 2026)
  assert.equal(editionYearFor(2026), 2026)
  assert.equal(editionYearFor(2027), 2027)
  assert.equal(editionYearFor(2028), 2027)
})

test('both editions and the personas validate', () => {
  assert.deepEqual([...old.errors, ...next.errors, ...themes.errors, ...personas.errors], [])
  const all = personas.fixtures
  // Long beast names and slides no persona happens to draw are expected warnings; copy problems are not
  assert.deepEqual(
    lintConfig(next.config, themes.themes, all).filter((w) => /banned word|share images|only \d+ slides/.test(w)),
    [],
  )
})

test('answers and caches without the newer keys still parse and build', () => {
  const bare = withoutNewKeys(statsOf('mixed'))
  assert.ok(parseStats(bare))
  const ids = story('mixed', 'a', bare).slides.map((s) => s.id)
  assert.ok(ids.every((id) => !id.startsWith('cardio') && id !== 'favorite-exercise' && id !== 'top-exercises'))
  assert.ok(!ids.includes('crew-all') && !ids.includes('crew-cardio'))
})

test('a malformed newer stat counts as missing, the rest stays', () => {
  const mixed = statsOf('mixed')
  const bad = {
    ...mixed,
    totalCardioSec: -1,
    monthlyCardioMin: [1, 2],
    topCardioDistance: { ...mixed.topCardioDistance, metric: 'miles' },
    crew: { ...mixed.crew, cardioHours: 'many' },
  }
  const parsed = parseStats(bad)
  assert.ok(parsed)
  assert.equal(parsed.totalCardioSec, undefined)
  assert.equal(parsed.monthlyCardioMin, undefined)
  assert.equal(parsed.topCardioDistance, undefined)
  assert.deepEqual(parsed.crew, { members: 5, workouts: 410, liftedKg: 1204000 })
  assert.equal(parsed.cardioSessions, mixed.cardioSessions)
  assert.deepEqual(withoutBadOptional(parsed), parsed)
  // Older keys stay strict
  assert.equal(parseStats({ ...mixed, totalWorkouts: -1 }), null)
})

test('cardio times and distances, also while counting up', () => {
  assert.equal(formatValue('totaltime', 45 * 60), '45')
  assert.equal(formatValue('totaltime', 348_000), '96:40')
  assert.equal(formatValue('totaltime', 45 * 60, undefined, 348_000), '0:45')
  assert.equal(formatValue('distanceTotal', 612_400, 'km_pace'), '612.4')
  assert.equal(formatValue('distanceTotal', 1_204_000, 'km_speed'), '1\u2009204')
  assert.equal(formatValue('distanceTotal', 12_345, 'km_speed', 1_204_000), '12')
  assert.equal(formatValue('distanceEntry', 21_100, 'km_pace'), '21.10')
  assert.equal(formatValue('distanceEntry', 500, 'km_pace', 21_100), '0.50')
  assert.equal(formatValue('distanceTotal', 18_400, 'm_pace100'), '18\u2009400')
  assert.equal(formatValue('distanceTotal', 900, 'm_pace100', 18_400), '900')
})

test('cardio slides use the right unit and words', () => {
  const cardio = statsOf('runner')
  const time = story('runner').slides.find((s) => s.id === 'cardio-time')!
  assert.equal(time.value?.text, '96:40')
  assert.equal(time.unit, 'HOURS OF CARDIO')
  assert.ok(time.announcement.startsWith('96 hours 40 minutes of cardio.'))
  const short = story('runner', 'a', { ...cardio, totalCardioSec: 45 * 60 }).slides.find((s) => s.id === 'cardio-time')!
  assert.equal(`${short.value?.text} ${short.unit}`, '45 MIN OF CARDIO')
  const swim = { name: 'Swimming', metric: 'm_pace100' as const, sessions: 9, distanceM: 18_400 }
  const metres = story('runner', 'a', { ...cardio, topCardioDistance: swim, longestCardio: null }).slides.find((s) => s.id === 'cardio-distance')!
  assert.equal(`${metres.value?.text} ${metres.unit}`, '18\u2009400 M')
})

test('every persona gets a complete story within 12 slides', () => {
  for (const persona of personas.fixtures) {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const ids = slideIds(persona.id, seed)
      assert.ok(ids.length <= 12, `${persona.id}:${seed} has ${ids.length} slides`)
      assert.equal(ids[0], 'intro')
      assert.equal(ids.at(-1), 'outro')
      assert.equal(new Set(ids).size, ids.length)
      assert.ok(ids.filter((id) => id.startsWith('crew')).length <= 1)
    }
  }
  for (const seed of ['a', 'b', 'c']) {
    assert.ok(!slideIds('regular', seed).some((id) => id.startsWith('cardio')))
    assert.ok(!slideIds('runner', seed).some((id) => ['total-lifted', 'total-reps', 'heaviest-lift', 'muscle-groups', 'favorite-exercise', 'top-exercises'].includes(id)))
    assert.ok(slideIds('mixed', seed).includes('cardio-time'))
  }
})

test('outro tiles: the 2027 order, DAYS fills a free place', () => {
  const tiles = (id: string, stats = statsOf(id)) => story(id, 'a', stats).slides.at(-1)!.tiles!.map((t) => t.label)
  assert.deepEqual(tiles('mixed'), ['WORKOUTS', 'KG LIFTED', 'CARDIO', 'RECORDS'])
  assert.deepEqual(tiles('runner'), ['WORKOUTS', 'CARDIO', 'RECORDS', 'DAYS'])
  assert.deepEqual(tiles('regular'), ['WORKOUTS', 'KG LIFTED', 'RECORDS', 'DAYS'])
  const oldTiles = buildStory(old.config, themes.themes, statsOf('beast'), 'a').slides.at(-1)!.tiles!
  assert.deepEqual(oldTiles.map((t) => t.label), ['WORKOUTS', 'DAYS', 'KG LIFTED', 'RECORDS'])
})

test('every 2027 slide has a chapter; 2026 has none', () => {
  assert.deepEqual(
    next.config.slides.map((s) => s.id).filter((id) => !CHAPTER_OF_SLIDE[id]),
    [],
  )
  assert.equal(chapterOf(2026, 'intro'), null)
  assert.equal(chapterOf(2028, 'records'), 'medal')
})
