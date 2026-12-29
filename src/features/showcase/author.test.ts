/** Release gate for the author texts (spec 20 §11.4): no placeholder, no drift between page and README. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AUTHOR, type Author } from './author.ts'

const PLACEHOLDER = /<<[A-Z_]+>>/

/** Everything that is wrong with the author texts; a function, so the tests below can feed it bad input. */
function problems(author: Author, source: string, readme: string): string[] {
  const found: string[] = []
  const check = (ok: boolean, message: string) => {
    if (!ok) found.push(message)
  }
  check(!PLACEHOLDER.test(source), 'placeholder in author.ts')
  check(!PLACEHOLDER.test(readme), 'placeholder in README.md')
  check(author.name.length > 0 && author.name.length <= 40, 'name length')
  check(author.role.length > 0 && author.role.length <= 60, 'role length')
  check(!author.role.endsWith('.'), 'role ends with a full stop')
  check(/^https:\/\/github\.com\/[A-Za-z0-9-]+\/?$/.test(author.github), 'github URL')
  if ('linkedin' in author) check(/^https:\/\/www\.linkedin\.com\/in\/[A-Za-z0-9\-_%]+\/?$/.test(author.linkedin ?? ''), 'linkedin URL')
  else check(!readme.includes('linkedin.com'), 'README links LinkedIn, author.ts does not')
  check(!source.includes('@'), 'author.ts contains an @ (no email)')
  for (const value of [author.name, author.role, author.github, author.linkedin]) {
    if (value !== undefined) check(readme.includes(value), `README lacks "${value}"`)
  }
  return found
}

const source = readFileSync(new URL('./author.ts', import.meta.url), 'utf8')
const readme = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8')

test('author.ts and README.md are complete and agree', () => {
  assert.deepEqual(problems(AUTHOR, source, readme), [])
})

test('the gate catches placeholders, drift and a dangling LinkedIn link', () => {
  const fails = (author: Author, authorSource: string, readmeText: string) => assert.notDeepEqual(problems(author, authorSource, readmeText), [])
  fails(AUTHOR, `${source}\n// <<AUTHOR_NAME>>`, readme)
  fails(AUTHOR, source, `${readme}\n<<AUTHOR_ROLE>>`)
  fails(AUTHOR, source, readme.replaceAll(AUTHOR.name, 'Somebody Else'))
  fails(AUTHOR, source, readme.replaceAll(AUTHOR.role, 'Something Else'))
  fails(AUTHOR, source, readme.replaceAll(AUTHOR.github, 'https://github.com/other'))
  fails(AUTHOR, source, `${readme}\nhttps://www.linkedin.com/in/someone`)
  fails({ ...AUTHOR, linkedin: 'https://linkedin.example' }, source, readme)
})
