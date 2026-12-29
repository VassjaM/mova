/**
 * Captures the showcase gallery, the link preview and the README media (spec 20 §11.2), with made-up data only.
 * Run: npm run showcase-shots. Dev-only; scratch output in .compact-check/showcase-shots/.
 */
import { readFileSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import '../compact-check/browsers.mjs'
import { chromium } from 'playwright'
import gifenc from 'gifenc'
import { buildCandidate, openPage, OUT, REPO, serve, writeOut } from '../compact-check/lib.mjs'
import { APP_DAY, draftWithHistory, friendlyData, MEMBER } from './fixtures.mjs'

const { GIFEncoder, quantize, applyPalette } = gifenc

const GALLERY = path.join(REPO, 'public', 'media', 'showcase')
const README = path.join(REPO, 'docs', 'readme')
const SCRATCH = path.join(OUT, 'showcase-shots')
const PORT = 4398

/** The day of the dashboard's snapshot test, so the pictures and the test show the same numbers. */
const SHOWCASE_DAY = '2026-12-23T09:00:00.000Z'

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }

const FPS = 15
const GIF_WIDTH = 480
const KB = 1000

/** Crew greets a first visit with an explanation; the screenshot is about the crew. */
function dismissIntro(page) {
  return page.getByRole('button', { name: 'GOT IT' }).click()
}

/** The eight phone screens of the gallery, in the order of AppGallery.tsx. */
const SCREENS = [
  { file: 'today', url: '/today' },
  { file: 'focus', url: '/workout', draft: true },
  { file: 'summary', url: '/workout/summary', draft: true },
  { file: 'crew', url: '/crew', prepare: dismissIntro },
  { file: 'member', url: `/crew/member/${MEMBER}` },
  { file: 'me', url: '/me' },
  { file: 'exercises', url: '/me/exercises' },
  { file: 'calendar', url: '/today/calendar' },
]

/** The grain layer is noise that PNG and JPEG cannot compress, and the showcase lays its own over the gallery anyway. */
const noGrain = (page) => page.evaluate(() => (document.documentElement.dataset.grain = 'off'))

const settle = (page, ms = 1200) => page.waitForTimeout(ms)
const show = (locator) => locator.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))

/** A screen of the signed-in app; reduced motion shows every entrance in its final state. */
async function appScreen(browser, base, route, options, save) {
  const onPage = (page) => {
    void friendlyData(page)
    // Runs after the storage script of openPage, so this draft replaces the phone check's
    if (route.draft) void page.addInitScript((draft) => localStorage.setItem('mova.workoutDraft', draft), JSON.stringify(draftWithHistory()))
  }
  const { page, context, errors } = await openPage(browser, base, route, { ...options, reducedMotion: 'reduce' }, { onPage, time: APP_DAY })
  await route.prepare?.(page)
  await settle(page)
  if (errors.length) throw new Error(`${route.url}: ${errors.join('; ')}`)
  await noGrain(page)
  const image = await page.screenshot(save)
  await context.close()
  return image
}

/** The signed-out showcase on a fixed day. */
async function showcase(browser, base, options) {
  const context = await browser.newContext({ ...options, timezoneId: 'Europe/Berlin', locale: 'en-GB' })
  const page = await context.newPage()
  await page.clock.install({ time: new Date(SHOWCASE_DAY) })
  await page.goto(`${base}/showcase`, { waitUntil: 'load' })
  await page.waitForSelector('#splash', { state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
  await noGrain(page)
  await settle(page, 2000)
  return { page, context }
}

/** Frames of `clip` while the clock is stepped by hand, so the timing does not depend on this machine. */
async function record(page, clip, seconds, during = {}) {
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 100))
  const frames = []
  for (let i = 0; i < Math.round(seconds * FPS); i++) {
    await during[i]?.()
    frames.push(await page.screenshot({ clip }))
    await page.clock.runFor(Math.round(1000 / FPS))
  }
  await page.clock.resume()
  return frames
}

/** How far from the surface colour a pixel may be and still count as it (RGB levels per channel). */
const SURFACE_TOLERANCE = 2

/**
 * Cards on a card of the same colour (the crew rows) leave anti-aliased edges 1-2 levels darker: invisible on the page,
 * but the palette rounds them to a much darker colour. So near-surface pixels become the surface colour first.
 */
function flattenSurface(images) {
  const counts = new Map()
  const { rgba } = images[0]
  for (let i = 0; i < rgba.length; i += 4) {
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const [surface] = [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))
  const target = [surface >> 16, (surface >> 8) & 255, surface & 255]
  for (const image of images) {
    for (let i = 0; i < image.rgba.length; i += 4) {
      if (target.every((value, c) => Math.abs(image.rgba[i + c] - value) <= SURFACE_TOLERANCE)) image.rgba.set(target, i)
    }
  }
}

/** One palette for all frames (no flicker); pixels that did not change are transparent, which keeps the file small. */
async function writeGif(browser, file, frames) {
  const page = await browser.newPage()
  const decode = async (png) => {
    const { data, width, height } = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
      const context = canvas.getContext('2d')
      context.drawImage(img, 0, 0)
      const pixels = context.getImageData(0, 0, img.width, img.height).data
      let text = ''
      for (let i = 0; i < pixels.length; i += 32768) text += String.fromCharCode(...pixels.subarray(i, i + 32768))
      return { data: btoa(text), width: img.width, height: img.height }
    }, png.toString('base64'))
    return { rgba: new Uint8Array(Buffer.from(data, 'base64')), width, height }
  }

  const images = []
  for (const frame of frames) images.push(await decode(frame))
  await page.close()
  flattenSurface(images)

  const sample = images.filter((_, i) => i % 6 === 0 || i === images.length - 1)
  const palette = quantize(Buffer.concat(sample.map((image) => image.rgba)), 255)
  const clear = palette.length
  const gif = GIFEncoder()
  let previous = null
  for (const { rgba, width, height } of images) {
    const indexed = applyPalette(rgba, palette)
    const pixels = previous ? indexed.map((value, i) => (value === previous[i] ? clear : value)) : indexed
    gif.writeFrame(pixels, width, height, {
      palette: previous ? undefined : [...palette, [0, 0, 0]],
      delay: Math.round(1000 / FPS),
      transparent: previous !== null,
      transparentIndex: clear,
      dispose: 1,
    })
    previous = indexed
  }
  gif.finish()
  writeOut(file, gif.bytes())
}

/** Clip around an element of the stage, scrolled to the middle of the screen. */
async function clipOf(page, locator, pad = 0) {
  await show(locator)
  await settle(page)
  const box = await locator.boundingBox()
  return { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad }
}

/** A phone whose 390 px stage comes out at most GIF_WIDTH wide. */
const gifPhone = { ...PHONE, deviceScaleFactor: GIF_WIDTH / PHONE.viewport.width }

async function gifs(browser, base) {
  const stageCard = (page, id) => page.locator(`#${id} [data-reveal="stage"]`)

  // Hold to log: a weight above the best, so the set lands as a gold record
  {
    const { page, context } = await showcase(browser, base, gifPhone)
    const weight = page.locator('#log').getByRole('button', { name: /increase weight/i })
    await show(weight)
    await weight.click()
    await weight.click()
    const hold = page.locator('#log button[aria-label^="Log set"]')
    const clip = await clipOf(page, stageCard(page, 'log'))
    const box = await hold.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const frames = await record(page, clip, 3.6, { 6: () => page.mouse.down(), 30: () => page.mouse.up() })
    await writeGif(browser, path.join(README, 'gif-hold.gif'), frames)
    await context.close()
  }
  // Goal celebration
  {
    const { page, context } = await showcase(browser, base, gifPhone)
    const clip = await clipOf(page, stageCard(page, 'goal'))
    const save = page.locator('#goal').getByRole('button', { name: 'SAVE A WORKOUT' })
    const frames = await record(page, clip, 4, { 6: () => save.dispatchEvent('click') })
    await writeGif(browser, path.join(README, 'gif-goal.gif'), frames)
    await context.close()
  }
  // Crew Giggle
  {
    const { page, context } = await showcase(browser, base, gifPhone)
    const stage = page.locator('#crew')
    await show(stage.getByRole('button', { name: /auto play/i }))
    await stage.getByRole('button', { name: /auto play/i }).click()
    const clip = await clipOf(page, stageCard(page, 'crew'))
    const giggle = stage.getByRole('button', { name: 'Giggle' })
    const frames = await record(page, clip, 3.6, { 5: () => giggle.dispatchEvent('click') })
    await writeGif(browser, path.join(README, 'gif-giggle.gif'), frames)
    await context.close()
  }
}

async function stageShots(browser, base) {
  // Progress: the chart is drawn and its record point is gold
  {
    const { page, context } = await showcase(browser, base, PHONE)
    const card = page.locator('#progress [data-reveal="stage"]')
    await show(card)
    await settle(page, 3000)
    await card.screenshot({ path: path.join(README, 'shot-progress.png') })
    await context.close()
  }
  // Dashboard: after the entrance, 12 months, an earlier month selected
  {
    const { page, context } = await showcase(browser, base, DESKTOP)
    const card = page.locator('#training [data-reveal="stage"]')
    await show(card)
    await settle(page, 3000)
    await card.getByRole('button', { name: '12 months' }).click()
    await settle(page)
    await card.getByRole('slider').focus()
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
    await card.getByRole('slider').blur()
    await settle(page)
    await card.screenshot({ path: path.join(README, 'shot-dashboard.png') })
    await context.close()
  }
  // Design system strip, for the "under the hood" highlight
  {
    const { page, context } = await showcase(browser, base, PHONE)
    const strip = page.locator('#hood').getByRole('button', { name: 'Play', exact: true }).locator('..')
    await show(strip)
    await settle(page, 2000)
    await strip.screenshot({ path: path.join(README, 'palette.png') })
    await context.close()
  }
}

/** README hero and link preview from poster.html. */
async function posters(browser, desktopShot, phoneShot) {
  const file = (relative) => readFileSync(path.join(REPO, relative))
  const font = (family, relative) => `@font-face { font-family: '${family}'; src: url(data:font/woff2;base64,${file(relative).toString('base64')}) format('woff2'); }`
  const css = [
    // Plain custom properties of tokens.css; its Tailwind at-rules are ignored by the browser
    file('src/styles/tokens.css').toString(),
    font('Poster Display', 'public/fonts/bebas-neue-latin-400.woff2'),
    font('Poster Text', 'node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2'),
  ].join('\n')

  for (const [target, width, height] of [
    [path.join(README, 'hero.png'), 1600, 800],
    [path.join(REPO, 'public', 'og.png'), 1200, 630],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.setContent(file('scripts/showcase-shots/poster.html').toString())
    await page.addStyleTag({ content: css })
    await page.evaluate(
      async ([desktop, phone]) => {
        for (const [id, b64] of [['desktop', desktop], ['phone', phone]]) {
          const img = document.getElementById(id)
          img.src = `data:image/png;base64,${b64}`
          await img.decode()
        }
        await document.fonts.ready
      },
      [desktopShot.toString('base64'), phoneShot.toString('base64')],
    )
    await page.screenshot({ path: target })
    await page.close()
  }
}

/** Fails when a file or folder is over its limit (spec 20 §11.3). */
function checkSizes() {
  const limits = [
    ...SCREENS.map((s) => [path.join(GALLERY, `${s.file}.jpg`), 180]),
    [path.join(GALLERY, 'desktop.jpg'), 180],
    [path.join(REPO, 'public', 'og.png'), 300],
    ...['hero', 'shot-progress', 'shot-dashboard', 'shot-me-desktop', 'palette'].map((n) => [path.join(README, `${n}.png`), 400]),
    ...['gif-hold', 'gif-goal', 'gif-giggle'].map((n) => [path.join(README, `${n}.gif`), 2500]),
  ]
  let failed = false
  const totals = new Map()
  for (const [file, limit] of limits) {
    const size = statSync(file).size / KB
    totals.set(path.dirname(file), (totals.get(path.dirname(file)) ?? 0) + size)
    failed ||= size > limit
    console.log(`${size > limit ? 'OVER' : 'ok  '} ${path.relative(REPO, file)} ${size.toFixed(0)} / ${limit} kB`)
  }
  for (const [folder, limit] of [[GALLERY, 1500], [README, 8000]]) {
    const size = totals.get(folder)
    failed ||= size > limit
    console.log(`${size > limit ? 'OVER' : 'ok  '} ${path.relative(REPO, folder)} ${size.toFixed(0)} / ${limit} kB`)
  }
  if (failed) process.exitCode = 1
}

rmSync(SCRATCH, { recursive: true, force: true })
const server = await serve(buildCandidate(undefined, 'showcase-shots'), PORT)
const browser = await chromium.launch()
try {
  const jpeg = (file) => ({ path: path.join(GALLERY, `${file}.jpg`), type: 'jpeg', quality: 82 })
  for (const screen of SCREENS) await appScreen(browser, server.url, screen, PHONE, jpeg(screen.file))
  // Me, not Crew: its stats fill a desktop screen, a small crew leaves half of it empty
  const me = { url: '/me' }
  await appScreen(browser, server.url, me, DESKTOP, jpeg('desktop'))

  const desktopMe = await appScreen(browser, server.url, me, DESKTOP, { path: path.join(README, 'shot-me-desktop.png') })
  const phoneToday = await appScreen(browser, server.url, { url: '/today' }, PHONE, { path: path.join(SCRATCH, 'phone-today.png') })
  await posters(browser, desktopMe, phoneToday)

  await stageShots(browser, server.url)
  await gifs(browser, server.url)
  checkSizes()
} finally {
  await browser.close()
  await server.close()
}
