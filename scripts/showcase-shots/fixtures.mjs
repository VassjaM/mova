/**
 * Made-up data of the screenshots on top of the phone check's mock backend: friendlier names than
 * "Mock User" and enough history for the statistics. No real member, account or workout is used.
 * Every app screen is taken on the same day, outside 1 Dec - 31 Jan: the Today screen then has no Wrapped
 * card, which the showcase leaves out (spec 20 D5). Everything with a date is set here for that reason.
 */
import { EXERCISE_ID, MOCK_ORIGIN, USER_ID, workoutDraft } from '../compact-check/fixtures.mjs'

/** Wednesday, mid-week: four weeks before the frozen date of the phone check. */
export const APP_DAY = '2026-11-18T09:00:00.000Z'

/** Days from the Monday of that week. */
const day = (offset) => new Date(Date.UTC(2026, 10, 16 + offset)).toISOString().slice(0, 10)

/** Usernames with a hyphen cannot belong to a real member (spec 20 D4). */
export const MEMBER = 'show-cy'

const profile = {
  id: USER_ID,
  username: 'show-ada',
  display_name: 'Ada',
  role: 'member',
  show_on_dashboard: true,
  created_at: '2026-09-01T08:00:00.000Z',
}

const member = (i, username, display_name, counts, extra = {}) => ({
  user_id: i === 1 ? USER_ID : `00000000-0000-4000-b000-${String(i).padStart(12, '0')}`,
  username,
  display_name,
  joined_on: '2026-09-01',
  is_me: false,
  shares: true,
  week_counts: [...counts, ...counts, ...counts],
  week_goals: Array(12).fill(3),
  week_sets: 24,
  week_lifted_kg: 800,
  week_prs: 0,
  last_workout_date: day(1),
  prev_workout_date: day(-3),
  week_cardio_sec: [0, 0, 0, 0],
  ...extra,
})

// Small weekly totals: five-digit sums collide with the cardio time in the app's crew card at 390 px
const CREW = [
  member(1, 'show-ada', 'Ada', [2, 3, 3, 3], { is_me: true, week_sets: 9, week_lifted_kg: 3200 }),
  member(2, 'show-bo', 'Bo', [3, 3, 2, 3], { week_prs: 1, week_sets: 38, week_lifted_kg: 2630, week_cardio_sec: [1800, 0, 0, 0] }),
  member(3, MEMBER, 'Cy', [1, 4, 3, 3], { week_goals: Array(12).fill(4), week_sets: 12, week_lifted_kg: 1720, last_workout_date: day(0) }),
  member(4, 'show-dot', 'Dot', [2, 2, 2, 1], { week_goals: Array(12).fill(2), week_lifted_kg: 610, week_cardio_sec: [3900, 0, 0, 0] }),
  member(5, 'show-eli', 'Eli', [1, 2, 3, 2], { week_sets: 9, week_lifted_kg: 410, last_workout_date: day(0) }),
  member(6, 'show-fay', 'Fay', [0, 3, 2, 3], { week_sets: 0, week_lifted_kg: 0, last_workout_date: day(-4), prev_workout_date: day(-6) }),
]

/** Twelve weeks of training: three workouts a week, one lighter week, a slow rise. This week: a run and a push day. */
const TRAINING = Array.from({ length: 12 }, (_, week) => {
  const back = (11 - week) * -7
  const offsets = week === 4 ? [0] : [0, 2, 4]
  // This week matches the two workouts on Today and in the calendar
  if (week === 11) {
    return [
      { workout_date: day(0), workout_count: 1, set_count: 0, volume_kg: 0, cardio_sec: 1680 },
      { workout_date: day(1), workout_count: 1, set_count: 9, volume_kg: 3200, cardio_sec: 0 },
    ]
  }
  return offsets.map((d, i) => ({
    workout_date: day(back + d),
    workout_count: 1,
    set_count: 16 + ((week + i) % 5),
    volume_kg: 3600 + week * 140 + i * 260,
    cardio_sec: i === 1 ? 1500 + week * 60 : 0,
  }))
}).flat()

const GROUPS = ['legs', 'back', 'chest', 'shoulders', 'arms']
const MUSCLE_SETS = TRAINING.flatMap((t, i) => [
  { workout_date: t.workout_date, muscle_group: GROUPS[i % GROUPS.length], set_count: 9 },
  { workout_date: t.workout_date, muscle_group: GROUPS[(i + 1) % GROUPS.length], set_count: 6 },
])

const record = (date, pr_type, value, reps, previous, exercise_name) => ({ date, pr_type, value, reps, previous, exercise_name, kind: 'weighted', metric: null })

const MEMBER_DETAIL = {
  shares: true,
  days: [
    { date: day(0), workouts: 1, sets: 12, lifted_kg: 1720, muscle_groups: ['legs', 'core'], cardio: [] },
    { date: day(-3), workouts: 1, sets: 14, lifted_kg: 3480, muscle_groups: ['back', 'arms'], cardio: [] },
    { date: day(-5), workouts: 1, sets: 11, lifted_kg: 2950, muscle_groups: ['chest', 'shoulders'], cardio: [] },
  ],
  // This week only, so it adds up to the sets of its one day
  muscle_sets: [
    { muscle_group: 'legs', sets: 9 },
    { muscle_group: 'core', sets: 3 },
  ],
  cardio: [],
  records: [record(day(0), 'weight', 105, 5, 100, 'Squat'), record(day(-3), 'weight', 70, 8, 67.5, 'Barbell Row')],
}

const summary = (n, offset, title, exercise_names, muscle_groups, set_count, volume_kg, cardio = null) => ({
  id: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`,
  workout_date: day(offset),
  week_start: day(Math.floor(offset / 7) * 7),
  title,
  started_at: `${day(offset)}T07:00:00.000Z`,
  finished_at: `${day(offset)}T08:00:00.000Z`,
  exercise_count: exercise_names.length,
  set_count,
  volume_kg,
  muscle_groups,
  exercise_names,
  cardio,
})

const run = [{ exercise_id: EXERCISE_ID, name: 'Running', metric: 'km_pace', entries: 1, distance_m: 5200, duration_sec: 1680 }]
const push = (n, offset) => summary(n, offset, 'Push day', ['Bench Press', 'Overhead Press'], ['chest', 'shoulders'], 9, 3200)
const pull = (n, offset) => summary(n, offset, 'Pull day', ['Barbell Row', 'Pull-Up'], ['back', 'arms'], 11, 4800)
const legs = (n, offset) => summary(n, offset, 'Legs', ['Squat', 'Romanian Deadlift'], ['legs'], 8, 7200)

/** Newest first. Two full weeks before this one, one day with two workouts: the calendar shows every mark. */
const SUMMARIES = [
  push(1, 1),
  summary(2, 0, 'Run', [], [], 0, 0, run),
  legs(3, -3),
  pull(4, -5),
  summary(5, -5, 'Run', [], [], 0, 0, run),
  push(6, -7),
  legs(7, -10),
  pull(8, -12),
  push(9, -14),
]

const RPCS = {
  workout_summaries: SUMMARIES,
  workout_summaries_between: SUMMARIES,
  crew_overview: CREW,
  crew_member: MEMBER_DETAIL,
  training_days: TRAINING,
  muscle_group_sets: MUSCLE_SETS,
  // The phone check's values (Bench Press, Incline Press, Row, Pull-Up) with dates of this week
  exercise_records: [0, 1, 2, 3].map((i) => ({
    exercise_id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, '0')}`,
    session_count: 6 - i,
    last_date: day(-3 - i),
    best_weight_kg: i < 3 ? 60 + i * 5 : null,
    best_weight_reps: i < 3 ? 5 : null,
    best_e1rm_kg: i < 3 ? 70 + i * 5 : null,
    max_reps: i < 3 ? null : 12,
    max_added_kg: null,
    max_added_reps: null,
    max_duration_sec: null,
    max_distance_m: null,
    best_sec_per_km: null,
  })),
  recent_records: [
    { exercise_id: EXERCISE_ID, workout_id: '00000000-0000-4000-a000-000000000001', workout_date: day(1), pr_type: 'weight', value: 80, reps: 5, previous: 77.5 },
  ],
}

const BODY_WEIGHT = [
  { measured_on: day(-6), body_weight_kg: 78.4 },
  { measured_on: day(-20), body_weight_kg: 79.1 },
]

const HEADERS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }

/** The phone check's workout, with a last time for both exercises, so no record sits next to "first time". */
export function draftWithHistory() {
  const draft = workoutDraft()
  const values = (reps, weightKg) => ({ reps, weightKg, addedWeightKg: null, durationSec: null })
  const last = [[values(8, 60), values(8, 60), values(7, 60)], [values(8, 40), values(8, 40)]]
  // The phone check's times are on its own date
  const moved = JSON.parse(JSON.stringify(draft).replaceAll('2026-12-16', day(2)))
  return { ...moved, exercises: moved.exercises.map((e, i) => ({ ...e, last: last[i], lastDate: day(-7) })) }
}

/** Page routes win over the context routes of the mock backend, so only these answers are replaced. */
export async function friendlyData(page) {
  await page.route(`${MOCK_ORIGIN}/rest/v1/**`, (route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const rpc = pathname.match(/\/rpc\/(\w+)/)?.[1]
    let body
    if (rpc) body = RPCS[rpc]
    else if (request.method() === 'GET' && pathname.endsWith('/profiles')) body = [profile]
    else if (request.method() === 'GET' && pathname.endsWith('/body_weight_log')) body = BODY_WEIGHT
    // The mock ignores filters: without this every exercise would count as archived
    else if (searchParams.get('archived_at') === 'not.is.null') body = []
    if (body === undefined || request.method() === 'OPTIONS') return route.fallback()
    const single = (request.headers().accept ?? '').includes('vnd.pgrst.object')
    return route.fulfill({ status: 200, headers: HEADERS, body: JSON.stringify(single ? body[0] : body) })
  })
}
