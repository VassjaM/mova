/**
 * Which look and slide set a story gets (spec 21 §2.1): the newest edition that is not after the
 * reviewed year. It depends on the reviewed year, never on today's date.
 */
export const EDITION_YEARS = [2026, 2027] as const
export type EditionYear = (typeof EDITION_YEARS)[number]

export function editionYearFor(year: number): EditionYear {
  return [...EDITION_YEARS].reverse().find((edition) => edition <= year) ?? EDITION_YEARS[0]
}
