/**
 * Guard of the public showcase (spec 20 §10.2): its code never reaches for data, storage or the
 * session-bound parts of the app, and its made-up data never leaks into the app.
 */
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const FORBIDDEN_MODULES = [
  'lib/supabase',
  'lib/storage',
  'features/workouts/outbox',
  'features/exercises/catalog',
  'features/exercises/favourites',
  'features/exercises/manageExercise',
  'features/profile/bodyWeight',
  'features/auth/profileCache',
  'features/stats/StatsDashboard',
  'features/stats/useStats',
]

/** A module exporting one of these fetches data. */
const FETCHING_HOOKS =
  /export\s+(?:async\s+)?(?:function|const)\s+(useRecentWorkouts|useWeeklyGoal|useCrew|useCrewMember|useRecords|useExerciseProgress|useStats|useRoutines|useCalendarMonth|useWrappedStats|useCatalog)\b/

/** Showcase-only modules nobody outside may import. */
const PRIVATE = /^features\/showcase\/(data|author|dashboard\/)/

// Static, side-effect and dynamic imports, plus re-exports
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g

const toModule = (file: string): string =>
  path
    .relative(SRC, file)
    .replaceAll('\\', '/')
    .replace(/(\/index)?\.tsx?$/, '')

/** The modules under src that `source`, lying at `file`, imports. */
function importsOf(file: string, source: string): { module: string; file: string | undefined }[] {
  return [...source.matchAll(IMPORT)].map(([, spec]) => {
    const base = path.resolve(path.dirname(file), spec!)
    const found = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')].find((f) => /\.tsx?$/.test(f) && existsSync(f))
    return { module: toModule(found ?? base), file: found }
  })
}

function violations(file: string, source: string): string[] {
  const inShowcase = toModule(file).startsWith('features/showcase/')
  return importsOf(file, source).flatMap(({ module, file: target }) => {
    if (!inShowcase) return PRIVATE.test(module) ? [`${toModule(file)} imports showcase-only ${module}`] : []
    const wrapped = module.startsWith('features/wrapped/') && module !== 'features/wrapped/engine/rng'
    const fetching = target !== undefined && FETCHING_HOOKS.test(readFileSync(target, 'utf8'))
    return FORBIDDEN_MODULES.includes(module) || wrapped || fetching ? [`${toModule(file)} imports ${module}`] : []
  })
}

const sources = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.tsx?$/.test(name) && !name.endsWith('.test.ts'))
  .map((name) => path.join(SRC, name))

test('the showcase imports nothing that reads or writes data, and nobody imports its made-up data', () => {
  assert.ok(sources.some((file) => toModule(file) === 'features/showcase/ShowcasePage'))
  assert.deepEqual(
    sources.flatMap((file) => violations(file, readFileSync(file, 'utf8'))),
    [],
  )
})

test('the guard notices a forbidden import', () => {
  const inside = path.join(SRC, 'features', 'showcase', 'Probe.tsx')
  for (const spec of ['../../lib/supabase', '../goals/useWeeklyGoal', '../wrapped/WrappedPage', '../stats/StatsDashboard']) {
    assert.equal(violations(inside, `import x from '${spec}'`).length, 1, spec)
    assert.equal(violations(inside, `const x = import('${spec}')`).length, 1, spec)
  }
  assert.deepEqual(violations(inside, "import { scopedRng } from '../wrapped/engine/rng'"), [])

  const outside = path.join(SRC, 'features', 'me', 'Probe.tsx')
  assert.equal(violations(outside, "import { HOLD_STAGE } from '../showcase/data'").length, 1)
  assert.equal(violations(outside, "import { AUTHOR } from '../showcase/author'").length, 1)
})
