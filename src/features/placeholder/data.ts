/**
 * All fake data of phase 2 in one module. Deleted piece by piece as real features land.
 */
export interface FakeCrewMember {
  username: string
  displayName: string
}

// Alphabetical on purpose: no ranking in the crew (PLAN §8)
export const CREW: FakeCrewMember[] = [
  { username: 'alex', displayName: 'Alex' },
  { username: 'bea', displayName: 'Bea' },
  { username: 'chris', displayName: 'Chris' },
  { username: 'dana', displayName: 'Dana' },
  { username: 'eli', displayName: 'Eli' },
  { username: 'fay', displayName: 'Fay' },
  { username: 'gus', displayName: 'Gus' },
  { username: 'hana', displayName: 'Hana' },
  { username: 'ivo', displayName: 'Ivo' },
  { username: 'jo', displayName: 'Jo' },
  { username: 'kai', displayName: 'Kai' },
  { username: 'lena', displayName: 'Lena' },
]

export const ME_ROWS: { param: string; title: string }[] = [
  { param: 'exercises', title: 'Exercises' },
  { param: 'goals', title: 'Goals' },
]

/** Sheet title for a demo param; unknown or missing falls back to "Demo". */
export function demoTitle(param: string | undefined): string {
  if (!param) return 'Demo'
  const member = CREW.find((c) => c.username === param)
  if (member) return member.displayName
  const row = ME_ROWS.find((r) => r.param === param)
  return row ? row.title : 'Demo'
}

export const FILLER_TEXT =
  'Placeholder text to make this panel tall enough for testing vertical scroll and per-panel scroll memory. Real content arrives in a later phase.'
