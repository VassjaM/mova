/**
 * Which living blobs run (spec 16 section 8). Pure functions only, so the rules are unit-tested.
 * The DOM side (observer, visibility listener) lives in blobRegistry.ts.
 */

export interface RunGates {
  /** The caller allows motion: switch on, no reduced motion, its panel is the committed tab, no sheet covers it. */
  allowed: boolean
  /** It intersects the viewport (shared IntersectionObserver). */
  onScreen: boolean
  /** The page is visible (not a background tab). */
  pageVisible: boolean
}

/** A blob may run only when every gate is open; the cap is applied on top (`pickRunning`). */
export const canRun = ({ allowed, onScreen, pageVisible }: RunGates): boolean => allowed && onScreen && pageVisible

export interface SlotCandidate {
  id: number
  /** Your own blob takes a slot before everyone else. */
  own: boolean
  /** Distance from the top of the screen, for "top to bottom" priority. */
  top: number
}

/** The ids that get a slot: own blobs first, then top to bottom on screen, at most `max`. */
export function pickRunning(candidates: readonly SlotCandidate[], max: number): Set<number> {
  const sorted = [...candidates].sort((a, b) => Number(b.own) - Number(a.own) || a.top - b.top || a.id - b.id)
  return new Set(sorted.slice(0, Math.max(0, max)).map((c) => c.id))
}
