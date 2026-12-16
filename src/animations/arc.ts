const lengths = new WeakMap<SVGGeometryElement, number>()

/**
 * Draw an SVG stroke from its start to the given fraction (0-1) by writing the dash
 * properties directly. Called every frame, so no tweens are created and the path
 * length is measured once per element. At exactly 0 the element is hidden, because a
 * round cap would render a dot.
 */
export function setArc(el: SVGGeometryElement, fraction: number): void {
  let length = lengths.get(el)
  if (length === undefined) {
    length = el.getTotalLength()
    lengths.set(el, length)
  }
  const clamped = Math.min(Math.max(fraction, 0), 1)
  el.style.strokeDasharray = String(length)
  el.style.strokeDashoffset = String(length * (1 - clamped))
  // 'inherit', not 'visible': a hidden ancestor (inactive pager panel) must still hide the arc
  el.style.visibility = clamped > 0 ? 'inherit' : 'hidden'
}

/** Drop the dash so the stroke is drawn in full (needed before the ring morphs into the check). */
export function clearArc(el: SVGGeometryElement): void {
  el.style.removeProperty('stroke-dasharray')
  el.style.removeProperty('stroke-dashoffset')
}
