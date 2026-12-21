/**
 * Type fitting (spec 09 §6.3): the largest display step that fits, by glyph count.
 * Every step carries its smaller twin for short viewports (height < 700 px, which includes the
 * landscape phone), so the viewport rule lives in CSS and never needs a resize listener.
 * The class names are written out in full so Tailwind can see them.
 */
const STEPS = [
  'type-display-hero [@media(max-height:699px)]:type-display-xl',
  'type-display-xl [@media(max-height:699px)]:type-display-l',
  'type-display-l [@media(max-height:699px)]:type-display-m',
  'type-display-m [@media(max-height:699px)]:type-display-s',
  'type-display-s [@media(max-height:699px)]:type-display-xs',
] as const

/** Glyph limits of the first four steps; anything longer uses the last step. */
const LIMITS = [3, 5, 9, 14] as const

/** Display classes for a text of `glyphs` characters (thin spaces count as glyphs). */
export function fitClass(glyphs: number): string {
  const index = LIMITS.findIndex((limit) => glyphs <= limit)
  return STEPS[index === -1 ? STEPS.length - 1 : index]
}

/**
 * Glyphs of the longest line of a wrapping text: the text is assumed to break into 1 to 3 lines,
 * and a single long word still counts in full.
 */
export function textGlyphs(text: string): number {
  const lines = text.length > 24 ? 3 : text.length > 12 ? 2 : 1
  const longestWord = Math.max(...text.split(/\s+/).map((word) => word.length))
  return Math.max(longestWord, Math.ceil(text.length / lines))
}
