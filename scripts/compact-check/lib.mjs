/**
 * Shared helpers of the dev-only check tools (spec 15 §12.2). Nothing here is shipped: Playwright is
 * a devDependency and this folder is never imported by the app.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { FROZEN_ISO, LOCALE, MEMBER_USERNAME, MOCK_KEY, MOCK_ORIGIN, EXERCISE_ID, TIME_ZONE, mockBackend, signedInStorage, workoutDraft } from './fixtures.mjs'

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Scratch folder inside the repo (git-ignored): the project rule is to write nothing outside the project folder. */
export const OUT = process.env.COMPACT_CHECK_OUT ?? path.join(REPO, '.compact-check')

/** The first value is the route; `auth` false = signed out; `draft` writes the workout fixture first. */
export const ROUTES = [
  { name: 'landing', url: '/', auth: false },
  { name: 'login', url: '/login', auth: false },
  { name: 'signup', url: '/signup', auth: false },
  { name: 'today', url: '/today' },
  { name: 'crew', url: '/crew' },
  { name: 'me', url: '/me' },
  { name: 'today-start', url: '/today/start' },
  { name: 'today-calendar', url: '/today/calendar' },
  { name: 'today-goal', url: '/today/goal' },
  { name: 'today-cardio', url: '/today/cardio' },
  { name: 'today-workout', url: '/today/workout/00000000-0000-4000-a000-000000000001' },
  { name: 'me-exercises', url: '/me/exercises' },
  { name: 'me-exercise', url: `/me/exercise/${EXERCISE_ID}` },
  { name: 'me-profile', url: '/me/profile' },
  { name: 'me-routines', url: '/me/routines' },
  { name: 'me-body-weight', url: '/me/body-weight' },
  { name: 'crew-member', url: `/crew/member/${MEMBER_USERNAME}` },
  { name: 'workout', url: '/workout', draft: true },
  { name: 'workout-summary', url: '/workout/summary', draft: true },
  { name: 'wrapped-preview', url: '/wrapped/preview', auth: false },
  { name: 'showcase', url: '/showcase', auth: false },
]

export const PHONES = [
  { name: '375x667', width: 375, height: 667 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '844x390', width: 844, height: 390 },
]

/** Wait after the first paint: entrances and one-off blob moments (BL7 cheer, 1.6 s) have ended by then. */
const SETTLE_MS = Number(process.env.COMPACT_CHECK_SETTLE_MS ?? 3000)

const MOCK_ENV = { ...process.env, VITE_SUPABASE_URL: MOCK_ORIGIN, VITE_SUPABASE_PUBLISHABLE_KEY: MOCK_KEY }
const VITE_BIN = path.join(REPO, 'node_modules', 'vite', 'bin', 'vite.js')

/** Build `dir` against the mock backend into `outDir`. */
function viteBuild(dir, outDir) {
  execFileSync(process.execPath, [VITE_BIN, 'build', '--outDir', outDir, '--emptyOutDir'], { cwd: dir, env: MOCK_ENV, stdio: 'inherit' })
}

/** Builds a commit or tag from a temporary worktree (same dependencies as the branch) into `outDir`. */
function buildRef(ref, outDir) {
  const tree = path.join(OUT, `worktree-${path.basename(outDir)}`)
  mkdirSync(OUT, { recursive: true })
  execFileSync('git', ['worktree', 'add', '--detach', tree, ref], { cwd: REPO, stdio: 'inherit' })
  try {
    // Same dependencies as the branch, so the baseline tree borrows its node_modules
    symlinkSync(path.join(REPO, 'node_modules'), path.join(tree, 'node_modules'), 'junction')
    viteBuild(tree, outDir)
  } finally {
    rmSync(path.join(tree, 'node_modules'), { force: true })
    execFileSync('git', ['worktree', 'remove', '--force', tree], { cwd: REPO, stdio: 'inherit' })
  }
  return outDir
}

/** The baseline build of a tag is immutable, so it is built once and reused (delete OUT to rebuild). */
export function buildBaseline(ref) {
  const outDir = path.join(OUT, `build-${ref}`)
  return existsSync(path.join(outDir, 'index.html')) ? outDir : buildRef(ref, outDir)
}

/** The branch as it is on disk, or (with `ref`) a committed state, so a run can go on while the working tree changes. */
export function buildCandidate(ref, tag = 'candidate') {
  const outDir = path.join(OUT, `build-${tag}`)
  if (ref) return buildRef(ref, outDir)
  viteBuild(REPO, outDir)
  return outDir
}

/** vite preview in this process: closing the returned handle stops it, no PID bookkeeping. */
export async function serve(outDir, port) {
  const server = await preview({
    configFile: false,
    root: path.dirname(outDir),
    logLevel: 'error',
    build: { outDir },
    preview: { port, strictPort: true, host: '127.0.0.1' },
  })
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise((resolve) => server.httpServer.close(resolve)) }
}

/**
 * One page, fully deterministic: frozen date, fixed zone, mock backend, signed-in storage on demand.
 * `context` options come from the caller (phone or desktop profile); `hooks.time` replaces the frozen date.
 */
export async function openPage(browser, baseUrl, route, contextOptions, hooks = {}) {
  const context = await browser.newContext({ ...contextOptions, timezoneId: TIME_ZONE, locale: LOCALE, serviceWorkers: 'block' })
  await mockBackend(context)
  const storage = route.auth === false ? {} : signedInStorage()
  if (route.draft) storage['mova.workoutDraft'] = JSON.stringify(workoutDraft())
  await context.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
  }, storage)
  const page = await context.newPage()
  // Time starts at the frozen date and then runs normally. A fixed Date would stop GSAP's ticker, and every
  // entrance (login, landing, ...) would stay invisible in the screenshots.
  await page.clock.install({ time: new Date(hooks.time ?? FROZEN_ISO) })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  hooks.onPage?.(page)
  await page.goto(baseUrl + route.url, { waitUntil: 'load' })
  await page.waitForSelector('#splash', { state: 'detached', timeout: 15_000 }).catch(() => {})
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(SETTLE_MS)
  // Sheets and entrances that are still sliding in would be caught half way; wait until nothing animates
  await page
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 })
    .catch(() => {})
  // Routes that load data after the first paint (e.g. me-exercise) would be caught on their placeholders
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 5000 }).catch(() => {})
  return { page, context, errors }
}

/** Counts differing pixels with a canvas in a blank page and builds a diff image (no image library needed). */
export async function diffImages(browser, a, b) {
  const page = await browser.newPage()
  try {
    return await page.evaluate(
      async ([aB64, bB64]) => {
        const load = (b64) =>
          new Promise((resolve, reject) => {
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = reject
            img.src = `data:image/png;base64,${b64}`
          })
        const [ia, ib] = await Promise.all([load(aB64), load(bB64)])
        const width = Math.max(ia.width, ib.width)
        const height = Math.max(ia.height, ib.height)
        const data = (img) => {
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, width, height)
        }
        const da = data(ia)
        const db = data(ib)
        const out = new ImageData(width, height)
        let count = 0
        for (let i = 0; i < da.data.length; i += 4) {
          const same = da.data[i] === db.data[i] && da.data[i + 1] === db.data[i + 1] && da.data[i + 2] === db.data[i + 2] && da.data[i + 3] === db.data[i + 3]
          if (same) {
            out.data[i] = out.data[i + 1] = out.data[i + 2] = 40
          } else {
            count += 1
            out.data[i] = 255
            out.data[i + 3] = 255
            continue
          }
          out.data[i + 3] = 255
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').putImageData(out, 0, 0)
        return { count, sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height], diff: canvas.toDataURL('image/png').split(',')[1] }
      },
      [a.toString('base64'), b.toString('base64')],
    )
  } finally {
    await page.close()
  }
}

/**
 * Data hooks the DOM check leaves out: the wide-only hooks of spec 15 R0.7 (they only feed wide CSS rules)
 * and attributes that change while the app runs.
 */
const IGNORED_DATA = [
  'data-stat-area',
  'data-span-full',
  'data-sticky-fits',
  'data-panel',
  'data-active',
  'data-active-title',
  'data-dragging',
  'data-mode',
]

/**
 * Structure of what a screen renders, without anything that animates: tags, text, role / aria
 * attributes and data-* attributes. Classes and inline styles are left out on purpose (wide-only variants
 * add classes). Only the data hooks listed in IGNORED_DATA (spec 15 R0.7 wide-only hooks, attributes that
 * change at runtime) are left out, so any other new data-* hook on a phone element fails the check. A <div> with display: contents and no role / aria
 * is unwrapped (spec 15 §12.1: it draws nothing); svg contents are skipped because living blobs redraw
 * their paths all the time.
 */
export function domSnapshot(page) {
  return page.evaluate((ignoredData) => {
    // Sheets (dialog) and the Wrapped player sit outside any main
    const roots = [...document.querySelectorAll('main, nav, dialog[open], [aria-roledescription="story"]')]
    const walk = (node, depth) => {
      if (node.nodeType === 3) {
        const text = node.textContent.trim()
        return text ? `${'  '.repeat(depth)}"${text}"\n` : ''
      }
      if (node.nodeType !== 1) return ''
      const tag = node.tagName.toLowerCase()
      // Spec 15 R0.7: the sidebar footer lives in the nav that phones hide
      // R0.7: also the hidden aria-hidden Wrapped card edge and hint (data-wide-only)
      if (node.hasAttribute('data-nav-footer') || node.hasAttribute('data-wide-only')) return ''
      const attrs = [...node.attributes]
        .filter((a) => a.name === 'role' || a.name === 'type' || a.name === 'href' || a.name === 'disabled' || a.name.startsWith('aria-') || (a.name.startsWith('data-') && !ignoredData.includes(a.name)))
        // data-* by name only: their values (ids, counters) are not markup
        .map((a) => (a.name.startsWith('data-') ? a.name : `${a.name}=${a.value}`))
        .sort()
        .join(' ')
      // A layout-only wrapper is invisible: its children count as the parent's own
      if (tag === 'div' && !attrs && getComputedStyle(node).display === 'contents') {
        let inner = ''
        for (const child of node.childNodes) inner += walk(child, depth)
        return inner
      }
      let out = `${'  '.repeat(depth)}<${tag}${attrs ? ' ' + attrs : ''}>\n`
      // aria-hidden content is decoration (rolling digits, icons): its inner nodes come and go with animation timing
      if (tag === 'svg' || node.getAttribute('aria-hidden') === 'true') return out
      for (const child of node.childNodes) out += walk(child, depth + 1)
      return out
    }
    // React's useId counter depends on render timing, not on markup
    return roots
      .map((root) => walk(root, 0))
      .join('---\n')
      .replace(/_r_[0-9a-z]+_/g, '_r_N_')
  }, IGNORED_DATA)
}

/** Snapshot taken twice until it stops changing: counters that roll up and similar short-lived nodes are not markup. */
export async function settledSnapshot(page) {
  let previous = await domSnapshot(page)
  for (let attempt = 0; attempt < 8; attempt++) {
    await page.waitForTimeout(400)
    const next = await domSnapshot(page)
    if (next === previous) return next
    previous = next
  }
  return previous
}

export function writeOut(file, data) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, data)
}

