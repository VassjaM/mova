/**
 * Behaviour checks (spec 19 §6.2). Complements the phone check: it drives real gestures and clicks.
 *
 *   npm run behaviour-check -- --ref v1.7.0 --parts pager --targets baseline   reference run, tag only
 *   npm run behaviour-check -- --ref v1.7.0 --parts pager                      parity: tag vs working tree
 *   npm run behaviour-check -- --ref v1.7.0 --parts n10,reorder
 *
 * Parts (--parts, comma list; default all):
 *   pager    G1-G11 + W1, runs on every target and the results must be identical
 *   n10      N10-1 / N10-2, runs on every target (the tag is expected to show the old text)
 *   reorder  D1-D10, working tree only (the features are built in later steps)
 * Targets (--targets): baseline (the --ref tag), candidate (the working tree, or --candidate <commit>).
 *
 * Touch gestures: Chromium with hasTouch and CDP Input.dispatchTouchEvent (Playwright has no touch-move API).
 * WebKit cannot be driven by touch locally, so it only runs the mouse check D8.
 * Same mock backend as the phone check; extra data is added per page with page.route, so fixtures.mjs stays as is.
 * Results: .compact-check/behaviour/ (pager-<label>.json is the parity reference). Exit code 1 on any failure.
 */
import './browsers.mjs'
import { chromium, webkit } from 'playwright'
import path from 'node:path'
import { OUT, buildBaseline, buildCandidate, openPage, serve, writeOut } from './lib.mjs'
import { MOCK_ORIGIN } from './fixtures.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const ref = option('ref', 'v1.7.0')
const candidateRef = option('candidate', '')
const tag = option('tag', 'candidate')
const portBase = Number(option('port-base', '4191'))
const parts = option('parts', 'pager,n10,reorder').split(',').filter(Boolean)
const targetNames = option('targets', 'baseline,candidate').split(',').filter(Boolean)
const RESULT_DIR = path.join(OUT, 'behaviour')

const failures = []
const log = (ok, label, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` ${detail}` : ''}`)
  if (!ok) failures.push(`${label} ${detail}`.trim())
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------- touch helpers (Chromium CDP) ----------

const touchContext = (width, height, extra = {}) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference', ...extra })

async function openTouch(browser, base, route, { width = 390, height = 844, hooks, extra } = {}) {
  const opened = await openPage(browser, base, route, touchContext(width, height, extra), hooks)
  const cdp = await opened.page.context().newCDPSession(opened.page)
  return { ...opened, cdp }
}

const send = (cdp, type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id })) })

/**
 * One finger from `from` to `to`. `hold` keeps the finger down after the last move and calls `onHold`
 * (a sample of the page while dragging). `before` runs while the finger is down, before the first move.
 */
async function drag(cdp, from, to, { steps = 20, stepMs = 16, hold = false, onHold, before } = {}) {
  await send(cdp, 'touchStart', [from])
  if (before) await before()
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await send(cdp, 'touchMove', [[from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]])
    await sleep(stepMs)
  }
  let sample
  if (hold) {
    await sleep(200)
    sample = await onHold?.()
  }
  await send(cdp, 'touchEnd', [])
  return sample
}

const trackX = (page) =>
  page.evaluate(() => {
    const track = document.querySelector('.pager-track')
    return track ? Math.round(new DOMMatrix(getComputedStyle(track).transform).m41 * 10) / 10 : null
  })
const pathOf = (page) => new URL(page.url()).pathname
const sheetCount = (page) => page.evaluate(() => document.querySelectorAll('dialog[open]').length)

/** The end state of one gesture: what must be identical on both refs. */
async function snapshot(page, midX = null) {
  await sleep(1000) // the settle runs up to ~0.5 s
  return { url: pathOf(page), x: await trackX(page), scrollY: await page.evaluate(() => Math.round(window.scrollY)), sheet: (await sheetCount(page)) > 0, midX }
}

// ---------- part 1: pager parity ----------

async function pagerPart(browser, label, base) {
  const W = 390
  const results = {}
  const expectations = []
  // Each gesture gets a fresh page: one result never leaks into the next
  const run = async (name, route, gesture, expected) => {
    const { page, context, cdp, errors } = await openTouch(browser, base, route)
    try {
      results[name] = await gesture(page, cdp)
      if (errors.length) results[name].pageError = errors[0]
    } finally {
      await context.close()
    }
    if (expected) expectations.push([name, expected, results[name]])
  }
  const today = { url: '/today' }
  const Y = 500
  const swipe = (page, cdp, from, to, options) => drag(cdp, from, to, options).then(() => snapshot(page))

  await run('G1', today, (p, c) => swipe(p, c, [340, Y], [340 - W * 0.6, Y], { steps: 24 }), (r) => r.url === '/crew')
  await run('G2', today, (p, c) => swipe(p, c, [340, Y], [340 - W * 0.15, Y], { steps: 24 }), (r) => r.url === '/today' && r.x === 0)
  await run('G3', today, (p, c) => swipe(p, c, [340, Y], [340 - W * 0.12, Y], { steps: 2, stepMs: 0 }), (r) => r.url === '/crew')
  await run(
    'G4',
    today,
    async (p, c) => {
      const mid = await drag(c, [100, Y], [220, Y], { steps: 20, hold: true, onHold: () => trackX(p) })
      return snapshot(p, mid)
    },
    (r) => r.url === '/today' && r.x === 0 && Math.abs(r.midX) < 120 && Math.abs(r.midX) > 0,
  )
  await run('G5', today, (p, c) => swipe(p, c, [195, 650], [195, 300], { steps: 24 }), (r) => r.url === '/today')
  await run(
    'G6',
    { url: '/crew' },
    async (p, c) => snapshot(p, await drag(c, [10, Y], [210, Y], { steps: 20 })),
    (r) => r.url === '/crew' && r.x !== 0,
  )
  await run('G6b', today, (p, c) => swipe(p, c, [W - 8, Y], [W - 208, Y], { steps: 20 }), (r) => r.url === '/today' && r.x === 0)
  await run(
    'G7',
    today,
    async (p, c) => {
      const box = await p.locator('[aria-label^="Weekly goal"]').first().boundingBox()
      const from = [Math.round(box.x + box.width / 2 + 60), Math.round(box.y + box.height / 2)]
      return swipe(p, c, from, [from[0] - 180, from[1]], { steps: 20 })
    },
    (r) => r.url === '/crew' && r.sheet === false,
  )
  await run(
    'G8',
    { url: '/today/goal' },
    async (p, c) => {
      const before = await trackX(p)
      const end = await swipe(p, c, [330, 500], [100, 500], { steps: 20 })
      return { ...end, xBefore: before }
    },
    (r) => r.x === r.xBefore && r.url === '/today/goal',
  )
  await run(
    'G9',
    today,
    async (p, c) => {
      await send(c, 'touchStart', [[340, Y, 0]])
      await send(c, 'touchMove', [[336, Y, 0]]) // under the 10 px axis lock
      await send(c, 'touchStart', [[336, Y, 0], [200, Y + 40, 1]])
      for (let i = 1; i <= 16; i++) {
        await send(c, 'touchMove', [[336 - i * 12, Y, 0], [200, Y + 40, 1]])
        await sleep(16)
      }
      await send(c, 'touchEnd', [])
      return snapshot(p)
    },
    (r) => r.url === '/today',
  )
  await run(
    'G10',
    today,
    async (p, c) => {
      const out = { steps: [] }
      for (const dir of [-1, -1, 1]) {
        await drag(c, [dir < 0 ? 340 : 60, Y], [dir < 0 ? 340 - W * 0.6 : 60 + W * 0.6, Y], { steps: 24 })
        out.steps.push((await snapshot(p)).url)
      }
      out.url = out.steps.at(-1)
      return out
    },
    (r) => r.steps.join() === '/crew,/me,/crew',
  )
  // The ignore rule is about the touch target, so the elements are placed on Today: no page has a search input in a panel
  const ignoreCase = (tagMarkup) => async (p, c) => {
    await p.evaluate((markup) => {
      document.querySelector('main').insertAdjacentHTML('beforeend', markup)
    }, tagMarkup)
    return swipe(p, c, [330, 400], [100, 400], { steps: 20 })
  }
  const box = 'style="position:fixed;left:40px;top:380px;width:320px;height:44px;z-index:9999"'
  await run('G11-input', today, ignoreCase(`<input type="search" ${box} />`), (r) => r.url === '/today' && r.x === 0)
  await run('G11-ignore', today, ignoreCase(`<div data-pager-ignore ${box}></div>`), (r) => r.url === '/today' && r.x === 0)

  // Workout screen (the swipe hook): same result on both refs
  await run(
    'W1',
    { url: '/workout', draft: true },
    async (p, c) => {
      // The visible exercise is the one slide that is neither inert nor aria-hidden
      const headings = () => p.evaluate(() => document.querySelector('div.w-full.shrink-0:not([aria-hidden])')?.innerText.split('\n')[0].trim() ?? null)
      const before = await headings()
      await drag(c, [300, 420], [70, 420], { steps: 20 })
      await sleep(1000)
      return { url: pathOf(p), before, after: await headings(), changed: before !== (await headings()) }
    },
    (r) => r.changed,
  )

  for (const [name, check, result] of expectations) log(check(result), `${label} ${name}`, JSON.stringify(result))
  writeOut(path.join(RESULT_DIR, `pager-${label}.json`), JSON.stringify({ label, results }, null, 2))
  return results
}

/** Parity: identical results; the mid-drag sample is a position in a moving drag, so it gets a small tolerance. */
function comparePager(a, b) {
  const diffs = []
  for (const name of Object.keys(a)) {
    const left = { ...a[name] }
    const right = { ...b[name] }
    const midDiff = Math.abs((left.midX ?? 0) - (right.midX ?? 0))
    delete left.midX
    delete right.midX
    // A page scroll is a free-hand distance: only "did it scroll" is comparable
    for (const side of [left, right]) if ('scrollY' in side) side.scrollY = side.scrollY > 0
    if (JSON.stringify(left) !== JSON.stringify(right) || midDiff > 3) diffs.push(name)
  }
  return diffs
}

// ---------- part 2: N10 ----------

/** A stateful mock: the archived list is empty until the insert was refused (another device archived it meanwhile). */
async function n10Hooks(page, state) {
  const json = (route, body, status = 200) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const archivedRow = () => ({
    id: '00000000-0000-4000-9000-000000000099',
    user_id: '00000000-0000-4000-8000-000000000001',
    slug: 'hip-thrust',
    name: 'Hip thrust',
    kind: 'weighted',
    muscle_group: 'legs',
    allows_added_weight: false,
    archived_at: '2026-12-10T09:00:00.000Z',
    created_at: '2026-12-01T00:00:00.000Z',
    cardio_metric: null,
    indoor_option: null,
  })
  await page.route(`${MOCK_ORIGIN}/rest/v1/exercises**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (method === 'POST') {
      state.refused = true
      return json(route, { code: '23505', message: 'duplicate key value violates unique constraint', details: '', hint: '' }, 409)
    }
    if (method === 'PATCH') {
      state.restored = true
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    }
    if (method === 'GET') {
      if (url.searchParams.get('archived_at')?.includes('not.is.null')) return json(route, state.refused && !state.restored ? [archivedRow()] : [])
      if (url.searchParams.get('id')) return json(route, archivedRow()) // the detail sheet after RESTORE IT
    }
    return route.fallback()
  })
}

async function n10Part(browser, label, base) {
  const state = {}
  const { page, context } = await openTouch(browser, base, { url: '/me/exercise-new?name=Hip%20thrust&group=legs&kind=weighted' }, { hooks: { onPage: (p) => n10Hooks(p, state) } })
  try {
    await page.getByRole('button', { name: 'CREATE' }).click()
    await page.waitForTimeout(1500)
    const body = await page.locator('dialog[open]').innerText()
    const archivedText = body.includes('You have an archived exercise with this name.')
    const activeText = body.includes('You already have an exercise with this name.')
    const restore = await page.getByRole('button', { name: 'RESTORE IT' }).count()
    const result = { label, archivedText, activeText, restoreButton: restore > 0 }
    // The tag is expected to show the old text (that proves the test); the branch must show the new one
    const isBaseline = label !== tag
    log(isBaseline ? activeText && !archivedText : archivedText && restore > 0, `${label} N10-1`, JSON.stringify(result))
    if (!isBaseline) {
      await page.getByRole('button', { name: 'RESTORE IT' }).click()
      await page.waitForTimeout(1500)
      const status = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((n) => n.textContent).join(' '))
      log(pathOf(page).startsWith('/me/exercise/') && status.includes('Restored Hip thrust'), `${label} N10-2`, `${pathOf(page)} "${status}"`)
    }
  } finally {
    await context.close()
  }
}

// ---------- part 3: reorder (D1-D10, working tree only) ----------

const uuid = (n, block = 'd') => `00000000-0000-4000-${block}000-${String(n).padStart(12, '0')}`
const ROUTINE_IDS = [uuid(1), uuid(2), uuid(3)]
const EX_IDS = [1, 2, 3, 4].map((n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`)
const CORS_HEADERS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }

/** Routines mock: stateful split order; records the RPC bodies. `splitFails` makes set_split_order answer 500. */
async function routinesHooks(page, state) {
  const rows = () =>
    ROUTINE_IDS.map((id, i) => ({
      id,
      name: ['Push', 'Pull', 'Legs'][i],
      rotation_position: state.order.indexOf(id),
      routine_exercises: i === 0 ? EX_IDS.map((exercise_id, p) => ({ position: p, exercise_id, target_sets: 3 })) : [{ position: 0, exercise_id: EX_IDS[0], target_sets: 3 }],
    })).sort((a, b) => a.name.localeCompare(b.name))
  await page.route(`${MOCK_ORIGIN}/rest/v1/routines**`, (route) => {
    if (route.request().method() !== 'GET') return route.fulfill({ status: 204, headers: CORS_HEADERS })
    return route.fulfill({ status: 200, headers: CORS_HEADERS, body: JSON.stringify(rows()) })
  })
  await page.route(`${MOCK_ORIGIN}/rest/v1/rpc/set_split_order`, async (route) => {
    state.splitBodies.push(route.request().postDataJSON())
    await sleep(state.splitDelayMs ?? 0)
    if (state.splitFails) return route.fulfill({ status: 500, headers: CORS_HEADERS, body: JSON.stringify({ message: 'boom' }) })
    state.order = route.request().postDataJSON().p_routine_ids
    return route.fulfill({ status: 200, headers: CORS_HEADERS, body: 'null' })
  })
  await page.route(`${MOCK_ORIGIN}/rest/v1/rpc/save_routines`, (route) => {
    state.saveBodies.push(route.request().postDataJSON())
    return route.fulfill({ status: 200, headers: CORS_HEADERS, body: JSON.stringify([ROUTINE_IDS[0]]) })
  })
}

const newState = () => ({ order: [...ROUTINE_IDS], splitBodies: [], saveBodies: [], splitFails: false })
const rowNames = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open] [data-row]')].map((row) => row.innerText.split('\n')[0].trim()))
const status = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open] [role="status"]')].map((n) => n.textContent.trim()).join(' '))
const center = async (locator) => {
  const b = await locator.boundingBox()
  return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2), b]
}
const gripOf = (page, index) => page.locator('dialog[open] [data-row]').nth(index).locator('[data-grip]')
const rowOf = (page, index) => page.locator('dialog[open] [data-row]').nth(index)

/** Touch-drags the grip of row `from` to just past the middle of row `to`'s far edge. */
async function dragRow(page, cdp, from, to, options = {}) {
  const [gx, gy] = await center(gripOf(page, from))
  const target = (await center(rowOf(page, to)))[2]
  const ty = to > from ? target.y + target.height - 6 : target.y + 6
  await drag(cdp, [gx, gy], [gx, ty], { steps: 24, ...options })
  await sleep(700)
}

const sheetTransform = (page) => page.evaluate(() => getComputedStyle(document.querySelector('dialog[open]')).transform)
const editButton = (page) => page.locator('dialog[open]').getByRole('button', { name: 'EDIT', exact: true })
const isIdentity = (t) => t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)'

async function reorderPart(chromiumBrowser, webkitBrowser, base) {
  const open = (browser, url, state, extra = {}) => openTouch(browser, base, { url }, { hooks: { onPage: (p) => routinesHooks(p, state) }, ...extra })
  const editorUrl = `/me/routine/${ROUTINE_IDS[0]}`
  const EX = ['Bench Press', 'Incline Dumbbell Press', 'Barbell Row', 'Pull-Up']

  {
    const state = newState()
    const { page, context, cdp } = await open(chromiumBrowser, editorUrl, state)
    try {
      await dragRow(page, cdp, 0, 2)
      const names = await rowNames(page)
      log(names.slice(0, 4).join() === [EX[1], EX[2], EX[0], EX[3]].join(), 'D1 order after drag', names.join(' | '))
      log(/moved to position 3/.test(await status(page)), 'D1 live region', await status(page))
      const save = page.getByRole('button', { name: 'SAVE ROUTINE' })
      log(await save.isEnabled(), 'D1 SAVE ROUTINE enabled')
      await save.click()
      await sleep(700)
      const saved = JSON.stringify(state.saveBodies.at(-1) ?? null)
      const idsInOrder = EX_IDS.map((id) => saved.indexOf(id))
      log(state.saveBodies.length === 1 && idsInOrder[1] < idsInOrder[2] && idsInOrder[2] < idsInOrder[0], 'D1 save_routines order', saved.slice(0, 200))
    } finally {
      await context.close()
    }
  }
  {
    // D1b: an edit made before a drag must survive the drop (the drop callback must not be stale)
    const state = newState()
    const { page, context, cdp } = await open(chromiumBrowser, editorUrl, state)
    try {
      await page.getByRole('button', { name: `More sets of ${EX[0]}` }).click()
      await page.locator('dialog[open] input').first().fill('Push day')
      await sleep(200)
      await dragRow(page, cdp, 1, 0)
      const names = await rowNames(page)
      const name = await page.locator('dialog[open] input').first().inputValue()
      const sets = await page.locator('dialog[open]').getByRole('group', { name: `Planned sets of ${EX[0]}` }).innerText()
      log(names[0] === EX[1] && names[1] === EX[0] && name === 'Push day' && /4/.test(sets), 'D1b edit then drag keeps the edit', `${names.slice(0, 2).join(' | ')} / "${name}" / sets "${sets.replace(/\s+/g, ' ')}"`)
    } finally {
      await context.close()
    }
  }
  {
    const state = newState()
    const { page, context, cdp } = await open(chromiumBrowser, editorUrl, state)
    try {
      const before = await rowNames(page)
      const [gx, gy] = await center(gripOf(page, 1))
      await drag(cdp, [gx, gy], [gx, gy + 4], { steps: 6 })
      await sleep(500)
      log(JSON.stringify(before) === JSON.stringify(await rowNames(page)), 'D2 order unchanged')
      log(await page.getByRole('button', { name: 'SAVE ROUTINE' }).isDisabled(), 'D2 SAVE ROUTINE disabled')
    } finally {
      await context.close()
    }
  }
  {
    const state = newState()
    const { page, context } = await open(chromiumBrowser, editorUrl, state)
    try {
      await page.getByRole('button', { name: `Move ${EX[1]} up` }).click()
      await sleep(500)
      const names = await rowNames(page)
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
      log(names[0] === EX[1] && focused === `Move ${EX[1]} down` && /moved to position 1/.test(await status(page)), 'D3 up button, focus on down, announcement', `${names[0]} / ${focused} / ${await status(page)}`)
    } finally {
      await context.close()
    }
  }
  {
    const state = newState()
    state.splitDelayMs = 800
    const { page, context, cdp } = await open(chromiumBrowser, '/me/routines', state)
    try {
      await editButton(page).click()
      await sleep(400)
      const before = await rowNames(page)
      await dragRow(page, cdp, 2, 0, { steps: 24 })
      // The RPC takes 800 ms: the new order must already show
      const immediate = await rowNames(page)
      log(immediate[0]?.startsWith('Legs'), 'D4 optimistic order', immediate.join(' | '))
      await sleep(1200)
      log(JSON.stringify(state.splitBodies.at(-1)?.p_routine_ids) === JSON.stringify([ROUTINE_IDS[2], ROUTINE_IDS[0], ROUTINE_IDS[1]]), 'D4 set_split_order body', JSON.stringify(state.splitBodies))
      log(before.length > 0 && (await rowNames(page))[0]?.startsWith('Legs'), 'D4 order after the server answered')
    } finally {
      await context.close()
    }
  }
  {
    const state = newState()
    state.splitFails = true
    const { page, context, cdp } = await open(chromiumBrowser, '/me/routines', state)
    try {
      await editButton(page).click()
      await sleep(400)
      const before = await rowNames(page)
      await dragRow(page, cdp, 2, 0)
      await sleep(800)
      log(JSON.stringify(before) === JSON.stringify(await rowNames(page)), 'D5 rows back in the old order')
      log((await page.locator('dialog[open] [role="alert"]').count()) > 0, 'D5 error line shown')
    } finally {
      await context.close()
    }
  }
  {
    const state = newState()
    const { page, context, cdp } = await open(chromiumBrowser, editorUrl, state)
    try {
      const [gx, gy] = await center(gripOf(page, 0))
      let maxMove = 0
      await drag(cdp, [gx, gy], [gx, gy + 160], {
        steps: 20,
        hold: true,
        onHold: async () => {
          const t = await sheetTransform(page)
          maxMove = isIdentity(t) ? 0 : 1
        },
      })
      await sleep(600)
      log(maxMove === 0 && isIdentity(await sheetTransform(page)) && (await sheetCount(page)) === 1, 'D6 sheet panel stays put and open')
    } finally {
      await context.close()
    }
  }
  {
    const { page, context, cdp } = await openTouch(chromiumBrowser, base, { url: '/workout/overview', draft: true })
    try {
      await editButton(page).click()
      await sleep(400)
      const before = await rowNames(page)
      await dragRow(page, cdp, 1, 0)
      const after = await rowNames(page)
      log(after[0] === before[1] && after[1] === before[0] && /moved to position 1/.test(await status(page)), 'D7 overview drag', `${before.join(' | ')} -> ${after.join(' | ')}`)
    } finally {
      await context.close()
    }
  }
  for (const [engineName, browser] of [['chromium', chromiumBrowser], ['webkit', webkitBrowser]]) {
    const state = newState()
    const opened = await openPage(browser, base, { url: editorUrl }, { viewport: { width: 1280, height: 800 } }, { onPage: (p) => routinesHooks(p, state) })
    try {
      const { page } = opened
      const cursor = await gripOf(page, 0).evaluate((el) => getComputedStyle(el).cursor)
      const [gx, gy] = await center(gripOf(page, 0))
      const target = (await center(rowOf(page, 2)))[2]
      await page.mouse.move(gx, gy)
      await page.mouse.down()
      await page.mouse.move(gx, target.y + target.height - 6, { steps: 20 })
      await sleep(150) // let the last move be processed before the release (WebKit)
      await page.mouse.up()
      await sleep(700)
      const names = await rowNames(page)
      log(cursor === 'grab' && names[2] === EX[0], `D8 mouse drag ${engineName}`, `cursor ${cursor}: ${names.join(' | ')}`)
    } finally {
      await opened.context.close()
    }
  }
  {
    const state = newState()
    const { page, context } = await open(chromiumBrowser, editorUrl, state, { width: 375, height: 667 })
    try {
      const li = rowOf(page, 0)
      const lineTwo = li.locator('[role="group"]').first()
      const controlRow = (await center(page.locator('dialog[open] [aria-label^="Fewer sets of"]').first()))[2]
      const line = (await center(lineTwo))[2]
      log(line.height <= controlRow.height + 2, 'D9 second line does not wrap at 375 x 667', `line ${line.height}px, control ${controlRow.height}px`)
    } finally {
      await context.close()
    }
  }
  await motionChecks(chromiumBrowser, base, open, editorUrl)
}

/** D10: reduced motion (no scale, no leftover transform) and a per-frame look at the drop (no flash of the old order). */
async function motionChecks(browser, base, open, editorUrl) {
  const probe = (page) =>
    page.evaluate(() => {
      const rows = [...document.querySelectorAll('dialog[open] [data-row]')]
      const live = (r) => { const t = r.style.transform.replace(/\s/g, ''); return t !== '' && t !== 'none' && !/^translate(3d)?\(0(px)?,0(px)?(,0(px)?)?\)$/.test(t) }
      return { scale: rows.map((r) => (live(r) ? new DOMMatrix(getComputedStyle(r).transform).a : 1)), inline: rows.some(live) }
    })
  {
    const { page, context, cdp } = await open(browser, editorUrl, newState(), { extra: { reducedMotion: 'reduce' } })
    try {
      const [gx, gy] = await center(gripOf(page, 0))
      const held = await drag(cdp, [gx, gy], [gx, gy + 140], { steps: 16, hold: true, onHold: () => probe(page) })
      await sleep(600)
      const after = await probe(page)
      log(held.scale.every((s) => s === 1) && !after.inline, 'D10 reduced motion: no scale while dragging, no inline transform after the drop', JSON.stringify({ held, after }))
    } finally {
      await context.close()
    }
  }
  // Frame sampler: every animation frame records the row order and whether an inline transform is left.
  // A flash = a frame with the old order and no transform after the drag has begun.
  const sampler = (page) =>
    page.evaluate(() => {
      window.__frames = []
      window.__sampling = true
      const tick = () => {
        const rows = [...document.querySelectorAll('dialog[open] [data-row]')]
        const live = (r) => { const t = r.style.transform.replace(/\s/g, ''); return t !== '' && t !== 'none' && !/^translate(3d)?\(0(px)?,0(px)?(,0(px)?)?\)$/.test(t) }
        window.__frames.push({ order: rows.map((r) => r.innerText.split('\n')[0].trim()).join('|'), inline: rows.some(live) })
        if (window.__sampling) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  const verdict = async (page, label) => {
    const frames = await page.evaluate(() => {
      window.__sampling = false
      return window.__frames
    })
    const old = frames[0].order
    const firstDrag = frames.findIndex((f) => f.inline)
    const flash = frames.filter((f, i) => i > firstDrag && firstDrag >= 0 && f.order === old && !f.inline).length
    const settled = frames.at(-1).order !== old && !frames.at(-1).inline
    log(firstDrag >= 0 && flash === 0 && settled, `D10 no old-order frame after the drop (${label})`, `${frames.length} frames, ${flash} flash frames`)
  }
  // The flash depends on frame timing, so one green run proves little: three runs per list
  for (let run = 1; run <= 3; run++) {
    {
      const { page, context, cdp } = await openTouch(browser, base, { url: '/workout/overview', draft: true })
      try {
        await editButton(page).click()
        await sleep(400)
        await sampler(page)
        await dragRow(page, cdp, 1, 0)
        await verdict(page, `overview ${run}/3`)
      } finally {
        await context.close()
      }
    }
    {
      const { page, context, cdp } = await open(browser, editorUrl, newState())
      try {
        await sampler(page)
        await dragRow(page, cdp, 0, 2)
        await verdict(page, `routine editor ${run}/3`)
      } finally {
        await context.close()
      }
    }
  }
}

// ---------- main ----------

const needed = new Set(targetNames)
const targets = []
if (needed.has('baseline')) targets.push({ name: 'baseline', label: ref, dir: buildBaseline(ref) })
if (needed.has('candidate') && (parts.includes('pager') || parts.includes('n10') || parts.includes('reorder'))) targets.push({ name: 'candidate', label: tag, dir: buildCandidate(candidateRef, tag) })

const servers = []
const browsers = []
try {
  const chromiumBrowser = await chromium.launch()
  browsers.push(chromiumBrowser)
  let webkitBrowser = null
  if (parts.includes('reorder')) {
    webkitBrowser = await webkit.launch()
    browsers.push(webkitBrowser)
  }
  const pagerResults = {}
  let port = portBase
  for (const target of targets) {
    const server = await serve(target.dir, port++)
    servers.push(server)
    console.log(`\n== ${target.label} (${target.name}) ==`)
    if (parts.includes('pager')) pagerResults[target.name] = await pagerPart(chromiumBrowser, target.label, server.url)
    if (parts.includes('n10')) await n10Part(chromiumBrowser, target.label, server.url)
    if (parts.includes('reorder') && target.name === 'candidate') await reorderPart(chromiumBrowser, webkitBrowser, server.url)
  }
  if (pagerResults.baseline && pagerResults.candidate) {
    const diffs = comparePager(pagerResults.baseline, pagerResults.candidate)
    log(diffs.length === 0, `pager parity ${ref} vs ${tag}`, diffs.length ? `differs: ${diffs.join(', ')}` : 'identical')
  }
} finally {
  for (const browser of browsers) await browser.close()
  for (const server of servers) await server.close()
}

if (failures.length) {
  console.error(`\n${failures.length} FAILED:\n${failures.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('\nAll selected behaviour checks passed.')
