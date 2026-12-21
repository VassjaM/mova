/**
 * The availability window (spec 09 §11, Q2): Wrapped exists only from 1 December to 31 January
 * (local date), for the year that is ending. Pure; the server enforces the same window (§9.0).
 */

/** The server refuses years before this one (spec 09 §9.0), so the client never offers them. */
const FIRST_YEAR = 2026

/** The reviewed year for a local date 'YYYY-MM-DD': December gives this year, January last year, else null. */
export function wrappedYearFor(today: string): number | null {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  const reviewed = month === 12 ? year : month === 1 ? year - 1 : null
  return reviewed !== null && reviewed >= FIRST_YEAR ? reviewed : null
}
