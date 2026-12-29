/** The showcase shows numbers about this repo (spec 20 D9): every one is compared with the repo itself. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { FACTS } from './facts.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const read = (file: string): string => readFileSync(path.join(REPO, file), 'utf8')
const count = (dir: string, extension: string): number => readdirSync(path.join(REPO, dir)).filter((name) => name.endsWith(extension)).length

const versions = FACTS.releases.map((r) => r.version)
const current = (JSON.parse(read('package.json')) as { version: string }).version

// A review is a file ending in -review.md; baselines and build notes do not count
test('specs, reviews and migrations match the folders', () => {
  assert.equal(FACTS.specs, count('docs/specs', '.md'))
  assert.equal(FACTS.reviews, count('docs/reviews', '-review.md'))
  assert.equal(FACTS.migrations, count('supabase/migrations', '.sql'))
})

test('the numbers in README.md match the facts', () => {
  const readme = read('README.md')
  const expected: [string, number][] = [
    ['releases', FACTS.releases.length],
    ['(?:feature )?specs', FACTS.specs],
    ['(?:code )?reviews', FACTS.reviews],
    ['database migrations', FACTS.migrations],
  ]
  for (const [noun, value] of expected) {
    const found = [...readme.matchAll(new RegExp(`\\b(\\d+) ${noun}\\b`, 'g'))].map((m) => Number(m[1]))
    assert.ok(found.length > 0, `README names no number of ${noun}`)
    for (const n of found) assert.equal(n, value, `README: ${noun}`)
  }
})

test('the phone check numbers match its script', async () => {
  // A computed URL: the script folder is plain JavaScript without types
  const lib = await import(pathToFileURL(path.join(REPO, 'scripts', 'compact-check', 'lib.mjs')).href)
  assert.equal(FACTS.phoneCheck.routes, lib.ROUTES.length)
  assert.equal(FACTS.phoneCheck.viewports, lib.PHONES.length)
  const engines = /option\('browsers', '([^']+)'\)/.exec(read('scripts/compact-check/run.mjs'))?.[1]?.split(',')
  assert.equal(FACTS.phoneCheck.engines, engines?.length)
})

test('releases: newest is package.json, newest first, and nothing from the NEXT.md table is missing', () => {
  assert.equal(versions[0], current)
  const order = (v: string) => v.split('.').reduce((sum, part) => sum * 1000 + Number(part), 0)
  assert.deepEqual(versions, [...new Set(versions)].sort((a, b) => order(b) - order(a)))
  const listed = [...read('docs/NEXT.md').matchAll(/\(\*\*v(\d+\.\d+\.\d+)\*\*\)/g)].map((m) => m[1]!)
  assert.ok(listed.length > 0)
  assert.deepEqual(
    listed.filter((v) => !versions.includes(v)),
    [],
  )
})

test('releases and dates match the git tags; only the version being released may still lack one', (t) => {
  let output = ''
  try {
    output = execFileSync('git', ['for-each-ref', '--format=%(refname:short) %(creatordate:short)', 'refs/tags/v*'], { cwd: REPO, encoding: 'utf8' })
  } catch {
    return t.skip('not a git checkout')
  }
  const tags = new Map(output.trim().split('\n').map((line) => line.trim().split(' ') as [string, string]))
  if (tags.size === 0) return t.skip('no tags fetched')
  for (const release of FACTS.releases) {
    const date = tags.get(`v${release.version}`)
    if (date === undefined) assert.equal(release.version, current, `no tag for ${release.version}`)
    else assert.equal(release.date, date, `date of ${release.version}`)
  }
  assert.deepEqual(
    [...tags.keys()].filter((tag) => !versions.includes(tag.slice(1))),
    [],
  )
})
