/**
 * Slide entrances W4-W11 (spec 09 §8). One timeline per slide, built from the data hooks the
 * layouts carry (`data-w`, `data-hero`, `data-count`, `data-row`, `data-bar` ...). Only transform,
 * opacity, SVG stroke and colour move. Reduced motion: opacity only, every final value at once.
 */
import { gsap, SplitText } from '../../../lib/gsap'
import { haptics } from '../../../lib/haptics'
import { duration, ease, sequence } from '../../../lib/motion'
import { formatValue } from '../engine/format'
import type { StatFormat } from '../engine/stats'
import type { ResolvedSlide, ThemeDef } from '../engine/types'
import type { AnimationRegistry } from './types'

const W = sequence.wrapped

interface Options {
  slide: ResolvedSlide
  theme: ThemeDef
  reduced: boolean
  delay: number
  registry: AnimationRegistry
  onSettled: () => void
}

/**
 * A token colour as the browser resolves it (plain tokens only: GSAP cannot parse color-mix). Read inside
 * the slide, so a chapter palette on the player counts (spec 21 §3.3).
 */
function tokenColor(scope: Element, token: string): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${token})`
  scope.append(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  return resolved
}

const all = <T extends Element>(root: Element, selector: string): T[] => gsap.utils.toArray<T>(selector, root)
const one = <T extends Element>(root: Element, selector: string): T | null => root.querySelector<T>(selector)

/** Delay of the i-th text element (non-uniform, the last value repeats). */
const textDelay = (i: number): number => W.textDelays[Math.min(i, W.textDelays.length - 1)]

/** Writes `format(n)` into a text node on every frame: no React render per frame. */
function countTo(
  tl: gsap.core.Timeline,
  node: HTMLElement,
  raw: number,
  text: (n: number) => string,
  at: number,
  seconds: number,
): void {
  const proxy = { n: 0 }
  node.textContent = text(0)
  tl.to(
    proxy,
    {
      n: raw,
      duration: seconds,
      ease: ease.snappy,
      onUpdate: () => {
        node.textContent = text(Number.isInteger(raw) ? Math.round(proxy.n) : proxy.n)
      },
      // The final text is always the exact value
      onComplete: () => {
        node.textContent = text(raw)
      },
    },
    at,
  )
}

/** Title (by theme), subtitle and footnote; a quote's hero text leads. Returns the end time. */
function addText(tl: gsap.core.Timeline, root: Element, theme: ThemeDef, skipTitle: boolean): void {
  const hero = one<HTMLElement>(root, '[data-hero]')
  const title = skipTitle ? null : one<HTMLElement>(root, '[data-w="title"]')
  const subtitle = one<HTMLElement>(root, '[data-w="subtitle"]')
  const footnote = one<HTMLElement>(root, '[data-w="footnote"]')
  // A big number's hero is animated by W6, not here
  const lead = hero && !one(root, '[data-count]') ? hero : null
  const list = [lead, title, subtitle, footnote].filter((el): el is HTMLElement => el !== null)

  list.forEach((el, i) => {
    const at = textDelay(i)
    if (el === title && theme.enter === 'wipe') {
      // Each line slides up inside its own mask (the split is undone at the end)
      const split = SplitText.create(el, { type: 'lines', mask: 'lines' })
      tl.from(split.lines, { yPercent: 100, duration: duration.base, ease: ease.snappy, stagger: W.wordStagger }, at)
      tl.add(() => split.revert())
    } else if (el === title && theme.enter === 'split') {
      const split = SplitText.create(el, { type: 'words,chars' })
      tl.from(split.chars, { opacity: 0, y: W.splitY, duration: duration.base, ease: ease.snappy, stagger: W.charStagger }, at)
      tl.add(() => split.revert())
    } else {
      tl.fromTo(el, { opacity: 0, y: W.textY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy }, at)
    }
  })
}

/** Everything that fades in under reduced motion. */
const REDUCED_TARGETS = [
  '[data-w]',
  '[data-hero]',
  '[data-unit]',
  '[data-row]',
  '[data-chart]',
  '[data-medal]',
  '[data-tile]',
  '[data-intro-avatar]',
  '[data-intro-label]',
  '[data-intro-chars]',
  '[data-outro-buttons]',
].join(',')

export function buildEntrance(root: HTMLElement, { slide, theme, reduced, delay, registry, onSettled }: Options): gsap.core.Timeline {
  const tl = gsap.timeline({ delay })

  if (reduced) {
    tl.fromTo(all(root, REDUCED_TARGETS), { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    tl.call(onSettled)
    registry.add(tl)
    return tl
  }

  const layout = slide.layout
  let skipTitle = false

  if (layout === 'intro') {
    skipTitle = true
    const avatar = one(root, '[data-intro-avatar]')
    const label = one(root, '[data-intro-label]')
    const lines = all<HTMLElement>(root, '[data-intro-chars]')
    if (avatar) tl.fromTo(avatar, { opacity: 0, scale: W.badgeScale }, { opacity: 1, scale: 1, duration: duration.base, ease: ease.snappy }, 0)
    if (label) tl.fromTo(label, { opacity: 0 }, { opacity: 1, duration: duration.base, ease: ease.snappy }, 0.04)
    if (lines.length > 0) {
      const split = SplitText.create(lines, { type: 'chars' })
      tl.from(split.chars, { opacity: 0, y: W.introY, duration: duration.base, ease: ease.snappy, stagger: W.charStagger }, 0.08)
      tl.add(() => split.revert())
    }
  }

  addText(tl, root, theme, skipTitle)

  if (layout === 'big-number') {
    const hero = one<HTMLElement>(root, '[data-hero]')
    const count = one<HTMLElement>(root, '[data-count]')
    const unit = one<HTMLElement>(root, '[data-unit]')
    const at = W.valueAfter
    if (count && slide.value) {
      const { raw, format, metric } = slide.value
      countTo(tl, count, raw, (n) => formatValue(format, n, metric, raw) ?? String(n), at, W.countUp)
    }
    if (unit) tl.fromTo(unit, { opacity: 0 }, { opacity: 1, duration: duration.base, ease: ease.snappy }, at)
    if (hero && slide.gold) {
      // Chalk while counting, gold once the number has landed (the class holds the final colour)
      gsap.set(hero, { color: tokenColor(root, '--text-hi') })
      tl.to(hero, { color: tokenColor(root, '--accent'), duration: duration.fast, ease: ease.color, clearProps: 'color' }, at + W.countUp + W.goldAfter)
    }
  }

  if (layout === 'ranking') {
    const rows = all<HTMLElement>(root, '[data-row]')
    const bars = all<HTMLElement>(root, '[data-bar]')
    const start = textDelay(1)
    rows.forEach((row, i) => {
      const at = start + W.rowDelays[Math.min(i, W.rowDelays.length - 1)]
      tl.fromTo(row, { opacity: 0, y: W.rowY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy }, at)
    })
    // A bar is a quantity: it grows from the left to its own length
    tl.fromTo(
      bars,
      { scaleX: 0 },
      { scaleX: (_i: number, el: Element) => Number((el as HTMLElement).dataset.scale), duration: duration.base, ease: ease.snappy, stagger: W.barStagger },
      start + W.barsAfter,
    )
  }

  if (layout === 'chart') {
    const bars = all<HTMLElement>(root, '[data-bar]')
    const labels = one(root, '[data-chart-labels]')
    const layer = one(root, '[data-highlight-layer]')
    const at = W.barsAfter
    tl.fromTo(
      bars,
      { scaleY: 0 },
      { scaleY: (_i: number, el: Element) => Number((el as HTMLElement).dataset.scale), duration: duration.base, ease: ease.snappy, stagger: W.barStagger },
      at,
    )
    if (labels) tl.fromTo(labels, { opacity: 0 }, { opacity: 1, duration: duration.base, ease: ease.snappy }, at)
    if (layer) {
      // The highlight colours in after the last bar has landed
      const landed = at + (bars.length - 1) * W.barStagger + duration.base
      gsap.set(layer, { opacity: 0 })
      tl.to(layer, { opacity: 1, duration: duration.fast, ease: ease.color }, landed + W.goldAfter)
    }
  }

  if (layout === 'badge') {
    const ring = one(root, '[data-ring]')
    const content = one(root, '[data-medal-content]')
    const number = one<HTMLElement>(root, '[data-medal-number]')
    if (ring) tl.fromTo(ring, { drawSVG: '0%' }, { drawSVG: '100%', duration: duration.emphasis, ease: ease.snappy }, 0)
    // The medal content appears only once the ring has closed
    const contentAt = duration.emphasis
    if (content) {
      tl.fromTo(content, { opacity: 0, scale: W.badgeScale }, { opacity: 1, scale: 1, duration: duration.base, ease: ease.bouncy }, contentAt)
    }
    if (registry.once('badge')) tl.call(() => haptics.success(), [], contentAt)
    if (slide.gold) {
      const goldAt = contentAt + duration.base + W.goldAfter
      if (ring) {
        gsap.set(ring, { stroke: tokenColor(root, '--primary-text') })
        tl.to(ring, { stroke: tokenColor(root, '--accent'), duration: duration.fast, ease: ease.color, clearProps: 'stroke' }, goldAt)
      }
      if (number) {
        gsap.set(number, { color: tokenColor(root, '--text-hi') })
        tl.to(number, { color: tokenColor(root, '--accent'), duration: duration.fast, ease: ease.color, clearProps: 'color' }, goldAt)
      }
    }
  }

  if (layout === 'outro') {
    const tiles = all<HTMLElement>(root, '[data-tile]')
    const buttons = one(root, '[data-outro-buttons]')
    tiles.forEach((tile, i) => {
      const at = textDelay(1) + W.tileDelays[Math.min(i, W.tileDelays.length - 1)]
      tl.fromTo(tile, { opacity: 0, y: W.tileY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy }, at)
      const number = one<HTMLElement>(tile, '[data-tile-number]')
      if (number) {
        const { raw, format = 'int', suffix } = number.dataset
        const final = Number(raw)
        const text = (n: number) => `${formatValue(format as StatFormat, n, undefined, final) ?? n}${suffix ? ` ${suffix}` : ''}`
        countTo(tl, number, final, text, at, duration.emphasis)
      }
    })
    // The buttons are clickable from the start; only their opacity waits for the last tile
    if (buttons) {
      const last = textDelay(1) + W.tileDelays[Math.min(Math.max(tiles.length - 1, 0), W.tileDelays.length - 1)]
      tl.fromTo(buttons, { opacity: 0 }, { opacity: 1, duration: duration.base, ease: ease.snappy }, last + duration.base)
    }
  }

  tl.call(onSettled)
  registry.add(tl)
  return tl
}
