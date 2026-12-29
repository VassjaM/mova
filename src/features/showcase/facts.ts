/**
 * Numbers about this repository that the showcase shows (spec 20 §9.4, D9).
 * facts.test.ts compares every value with the repo, so none of them can quietly go stale.
 */
export interface Release {
  version: string
  /** Date of the git tag, 'YYYY-MM-DD'. */
  date: string
  line: string
}

export const REPO_URL = 'https://github.com/VassjaM/mova'

/** Newest first. The newest entry is the version in package.json. */
const RELEASES: readonly Release[] = [
  { version: '1.9.2', date: '2026-12-29', line: 'MOVA favicon' },
  { version: '1.9.1', date: '2026-12-29', line: 'Crew totals fit on every phone' },
  { version: '1.9.0', date: '2026-12-29', line: 'Public showcase and a new README' },
  { version: '1.8.0', date: '2026-12-28', line: 'Polish: drag to reorder, one swipe recognizer, lint clean' },
  { version: '1.7.0', date: '2026-12-28', line: 'Me exercises and managing your own exercises' },
  { version: '1.6.1', date: '2026-12-28', line: 'Fixes from the code reviews' },
  { version: '1.6.0', date: '2026-12-23', line: 'Desktop and large screens' },
  { version: '1.5.0', date: '2026-12-22', line: 'Living Blobatars' },
  { version: '1.4.2', date: '2026-12-22', line: 'Fix: the saved workout card stays visible on Today' },
  { version: '1.4.1', date: '2026-12-22', line: 'Fix: SAVE WORKOUT is always reachable on the summary' },
  { version: '1.4.0', date: '2026-12-22', line: 'Exercise browsing, favourites and settings' },
  { version: '1.3.0', date: '2026-12-22', line: 'Cardio' },
  { version: '1.2.0', date: '2026-12-22', line: 'Start page for signed-out visitors' },
  { version: '1.1.0', date: '2026-12-21', line: 'Polish: code splitting, crew animations, accessibility' },
  { version: '1.0.0', date: '2026-12-21', line: 'First release: from foundation to Wrapped' },
]

export const FACTS = {
  specs: 21,
  reviews: 20,
  migrations: 13,
  releases: RELEASES,
  /** The local phone check (scripts/compact-check): every route on every viewport in every engine. */
  phoneCheck: { viewports: 4, engines: 2, routes: 21 },
}
