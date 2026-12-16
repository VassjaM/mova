import { gsap } from '../lib/gsap'

/**
 * Draw an SVG stroke from 12 o'clock to the given fraction (0-1).
 * At exactly 0 the element is hidden, because a round cap would render a dot.
 */
export function setArc(el: SVGGeometryElement, fraction: number): void {
  const clamped = Math.min(Math.max(fraction, 0), 1)
  gsap.set(el, { drawSVG: `0% ${clamped * 100}%`, visibility: clamped > 0 ? 'visible' : 'hidden' })
}
