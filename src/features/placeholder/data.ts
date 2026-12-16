/**
 * All fake data of phase 2 in one module. Deleted piece by piece as real features land.
 */
export interface FakeWorkout {
  id: string
  title: string
  meta: string
}

const WORKOUT_TITLES = [
  'Push day',
  'Pull day',
  'Leg day',
  'Upper body',
  'Lower body',
  'Full body',
  'Chest and triceps',
  'Back and biceps',
  'Shoulders',
  'Core',
  'Pull day',
  'Push day',
]

const WORKOUT_DATES = [
  'Mon 14 Dec',
  'Sat 12 Dec',
  'Thu 10 Dec',
  'Tue 8 Dec',
  'Sun 6 Dec',
  'Fri 4 Dec',
  'Wed 2 Dec',
  'Mon 30 Nov',
  'Sat 28 Nov',
  'Thu 26 Nov',
  'Tue 24 Nov',
  'Sun 22 Nov',
]

export const WORKOUTS: FakeWorkout[] = WORKOUT_TITLES.map((title, i) => ({
  id: `w${i + 1}`,
  title,
  meta: `${WORKOUT_DATES[i]} · ${40 + ((i * 7) % 35)} min · ${12 + ((i * 5) % 14)} sets`,
}))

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
  { param: 'settings', title: 'Settings' },
  { param: 'admin', title: 'Admin' },
]

export const MUSCLE_CHIPS = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'CORE', 'GLUTES', 'CALVES', 'FOREARMS']

/** Sheet title for a demo param; unknown or missing falls back to "Demo". */
export function demoTitle(param: string | undefined): string {
  if (!param) return 'Demo'
  if (param === 'start') return 'Start workout'
  const workout = WORKOUTS.find((w) => w.id === param)
  if (workout) return workout.title
  const member = CREW.find((c) => c.username === param)
  if (member) return member.displayName
  const row = ME_ROWS.find((r) => r.param === param)
  return row ? row.title : 'Demo'
}

export const FILLER_TEXT =
  'Placeholder text to make this panel tall enough for testing vertical scroll and per-panel scroll memory. Real content arrives in a later phase.'
