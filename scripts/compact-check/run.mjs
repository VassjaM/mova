/**
 * Phone check (spec 15 §12.2): the branch must look and render exactly like the tag on every phone.
 *
 *   npm run compact-check                 all routes, 4 viewports, WebKit + Chromium
 *   npm run compact-check -- --routes today,crew --browsers chromium --ref v1.5.0
 *
 * Both builds use a mock backend (fixtures.mjs): no account, no secrets. Exit code 1 on any difference.
 */
import './browsers.mjs'
import { chromium, webkit } from 'playwright'
import path from 'node:path'
import { OUT, PHONES, ROUTES, buildBaseline, buildCandidate, diffImages, openPage, serve, settledSnapshot, writeOut } from './lib.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const ref = option('ref', 'v1.5.0')
const candidateRef = option('candidate', '') // a commit to check instead of the working tree
const tag = option('tag', 'candidate') // names the build and failure folders, so two runs can go side by side
const portBase = Number(option('port-base', '4181'))
const routeFilter = option('routes', '')?.split(',').filter(Boolean)
const browserFilter = option('browsers', 'webkit,chromium').split(',')
const viewportFilter = option('viewports', '')?.split(',').filter(Boolean)

const routes = routeFilter.length ? ROUTES.filter((r) => routeFilter.includes(r.name)) : ROUTES
const phones = viewportFilter.length ? PHONES.filter((p) => viewportFilter.includes(p.name)) : PHONES
const engines = { webkit, chromium }

// A phone is touch, coarse and hover: none, like an iPhone (no gaze chunk, no hover rules)
const phoneContext = (phone, reducedMotion) => ({
  viewport: { width: phone.width, height: phone.height },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  reducedMotion,
})

const failures = []
let checked = 0


const CONCURRENCY = Number(option('concurrency', '3'))
// Extra captures of a route whose pixels differ (see checkOne)
const RETRIES = Number(option('retries', '2'))

async function checkOne(browser, engineName, phone, route) {
  const label = `${engineName} ${phone.name} ${route.name}`
  const base = path.join(OUT, 'failures', tag, engineName, phone.name, route.name)
  // Own count: with parallel jobs, failures.length also grows from other routes
  const mine = []

  // 1. Pixels, with motion reduced so blobs hold still (spec 16 §8). Both sides at the same time.
  const shotOf = async (side, server) => {
    const { page, context, errors } = await openPage(browser, server.url, route, phoneContext(phone, 'reduce'))
    const shot = await page.screenshot()
    if (errors.length) console.warn(`  page error (${side}, ${label}): ${errors[0]}`)
    await context.close()
    return shot
  }
  // 2. Markup, with normal motion: catches changed structure a still screenshot would miss
  const treeOf = async (server) => {
    const { page, context } = await openPage(browser, server.url, route, phoneContext(phone, 'no-preference'))
    const tree = await settledSnapshot(page)
    await context.close()
    return tree
  }
  const [shotBase, shotCand, treeBase, treeCand] = await Promise.all([shotOf('baseline', baseline), shotOf('candidate', candidate), treeOf(baseline), treeOf(candidate)])
  let shots = { baseline: shotBase, candidate: shotCand }
  const trees = { baseline: treeBase, candidate: treeCand }
  // WebKit now and then catches a blob eye, a caret or a half-loaded sheet. A real change shows up in every
  // capture; a flake does not. So both sides are captured again, and only a difference that persists fails.
  // The 0-pixel rule itself stays: one identical pair is enough, but it must be exactly identical.
  const differs = async (pair) => {
    if (pair.baseline.equals(pair.candidate)) return null
    const result = await diffImages(browser, pair.baseline, pair.candidate)
    return result.count > 0 || result.sizeA.join() !== result.sizeB.join() ? result : null
  }
  let result = await differs(shots)
  for (let retry = 1; result && retry <= RETRIES; retry++) {
    console.warn(`  pixels differ (${label}), capturing both sides again (${retry}/${RETRIES})`)
    shots = { baseline: await shotOf('baseline', baseline), candidate: await shotOf('candidate', candidate) }
    result = await differs(shots)
  }
  if (result) {
    writeOut(`${base}-baseline.png`, shots.baseline)
    writeOut(`${base}-candidate.png`, shots.candidate)
    writeOut(`${base}-diff.png`, Buffer.from(result.diff, 'base64'))
    mine.push(`${label}: ${result.count} differing pixels (images: ${base}-*.png)`)
  }

  if (trees.baseline !== trees.candidate) {
    writeOut(`${base}-baseline.dom.txt`, trees.baseline)
    writeOut(`${base}-candidate.dom.txt`, trees.candidate)
    mine.push(`${label}: DOM structure differs (${base}-*.dom.txt)`)
  }
  failures.push(...mine)
  checked += 1
  console.log(`${mine.length ? 'FAIL' : 'ok  '} ${label}`)
}

const baselineDir = buildBaseline(ref)
const candidateDir = buildCandidate(candidateRef, tag)
const baseline = await serve(baselineDir, portBase)
const candidate = await serve(candidateDir, portBase + 1)

try {
  for (const engineName of browserFilter) {
    const browser = await engines[engineName].launch()
    try {
      const jobs = phones.flatMap((phone) => routes.map((route) => ({ phone, route })))
      // A few pages at a time: the full matrix is hundreds of page loads
      const worker = async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) await checkOne(browser, engineName, job.phone, job.route)
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    } finally {
      await browser.close()
    }
  }
} finally {
  await baseline.close()
  await candidate.close()
}

console.log(`\n${checked} route x viewport x browser combinations checked against ${ref}.`)
if (failures.length) {
  console.error(`\n${failures.length} FAILED:\n${failures.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('0 differing pixels, identical structure.')
