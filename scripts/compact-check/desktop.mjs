/**
 * Desktop screenshot pass (spec 15 §3 and §16 step 0): what every page looks like at the desktop
 * sizes, plus a horizontal-overflow check. Used before the wide layouts (to confirm the audit) and
 * again after them.
 *
 *   npm run desktop-shots -- --label before --target baseline      (tag build, default v1.5.0)
 *   npm run desktop-shots -- --label after --target candidate      (this branch)
 *
 * Images go to <COMPACT_CHECK_OUT>/desktop/<label>/<size>/<route>.png, never into the repo.
 */
import './browsers.mjs'
import { chromium } from 'playwright'
import path from 'node:path'
import { OUT, ROUTES, buildBaseline, buildCandidate, openPage, serve, writeOut } from './lib.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const label = option('label', 'before')
const target = option('target', 'baseline')
const ref = option('ref', 'v1.5.0')
const routeFilter = option('routes', '')?.split(',').filter(Boolean)
const sizeFilter = option('sizes', '')?.split(',').filter(Boolean)
const motion = option('motion', 'reduce')

const SIZES = [
  [1024, 768],
  [1280, 720],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
].map(([width, height]) => ({ name: `${width}x${height}`, width, height }))

const routes = routeFilter.length ? ROUTES.filter((r) => routeFilter.includes(r.name)) : ROUTES
const sizes = sizeFilter.length ? SIZES.filter((s) => sizeFilter.includes(s.name)) : SIZES

const dir = target === 'candidate' ? buildCandidate() : buildBaseline(ref)
const server = await serve(dir, target === 'candidate' ? 4184 : 4183)
const browser = await chromium.launch()
const overflow = []

try {
  for (const size of sizes) {
    for (const route of routes) {
      const { page, context, errors } = await openPage(browser, server.url, route, {
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 1,
        reducedMotion: motion,
      })
      const file = path.join(OUT, 'desktop', label, size.name, `${route.name}.png`)
      writeOut(file, await page.screenshot())
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (wide > 0) overflow.push(`${size.name} ${route.name}: ${wide}px of sideways scrolling`)
      if (errors.length) console.warn(`  page error (${size.name} ${route.name}): ${errors[0]}`)
      await context.close()
      console.log(`shot ${size.name} ${route.name}`)
    }
  }
} finally {
  await browser.close()
  await server.close()
}

console.log(`\nImages: ${path.join(OUT, 'desktop', label)}`)
console.log(overflow.length ? `Sideways scrolling:\n${overflow.map((o) => `  - ${o}`).join('\n')}` : 'No sideways scrolling.')
