/**
 * Seeded random numbers (spec 09 §5.1). Every decision gets its own scope, so adding or removing
 * one slide never changes the picks of the others. Same seed + scope = same numbers on every device.
 */

/** FNV-1a, 32 bit, over UTF-16 code units. */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** mulberry32: small, fast, good enough for picking copy. Returns numbers in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rng = () => number

/** A generator for one decision, e.g. `variant:total-workouts`. */
export function scopedRng(seed: string, scope: string): Rng {
  return mulberry32(fnv1a(`${seed}|${scope}`))
}

/** A new array in seeded order (Fisher-Yates). */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = out[i]
    out[i] = out[j]
    out[j] = swap
  }
  return out
}

/** One item in seeded order, or undefined for an empty list. */
export function pickOne<T>(items: readonly T[], rng: Rng): T | undefined {
  return items.length === 0 ? undefined : items[Math.floor(rng() * items.length)]
}

/** A random-looking seed string for the preview's NEW SEED button. */
export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 8)
}
