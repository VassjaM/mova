/**
 * Fake backend for the phone check. Every request to the mock Supabase origin is answered here, so
 * the check needs no account, no password and no network (spec 15 §12.2). All ids and names are
 * made up. Dates are derived from the frozen clock, so both builds see the same data.
 */

export const MOCK_ORIGIN = 'https://mock.supabase.test'
export const MOCK_KEY = 'mock-publishable-key'

/** Wednesday 16 Dec 2026, 10:00 in Berlin: inside the Wrapped window, mid-week. */
export const FROZEN_ISO = '2026-12-16T09:00:00.000Z'
export const TIME_ZONE = 'Europe/Berlin'
export const LOCALE = 'en-GB'

const WEEK_START = '2026-12-14'
const day = (offset) => {
  const d = new Date(Date.UTC(2026, 11, 14 + offset))
  return d.toISOString().slice(0, 10)
}

export const USER_ID = '00000000-0000-4000-8000-000000000001'
const EMAIL = 'mock.user@example.invalid'

const profile = {
  id: USER_ID,
  username: 'mock-user',
  display_name: 'Mock User',
  role: 'member',
  show_on_dashboard: true,
  created_at: '2026-09-01T08:00:00.000Z',
}

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** A structurally valid but unsigned token; the mock backend never verifies it. */
function fakeSession() {
  const expiresAt = Math.floor(Date.parse(FROZEN_ISO) / 1000) + 365 * 24 * 3600
  const user = { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: EMAIL, app_metadata: {}, user_metadata: {}, created_at: profile.created_at }
  const token = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER_ID, role: 'authenticated', exp: expiresAt })}.mock`
  return { access_token: token, refresh_token: 'mock-refresh', token_type: 'bearer', expires_in: 365 * 24 * 3600, expires_at: expiresAt, user }
}

const GROUPS = [
  { key: 'chest', label: 'Chest', sort_order: 1 },
  { key: 'back', label: 'Back', sort_order: 2 },
  { key: 'shoulders', label: 'Shoulders', sort_order: 3 },
  { key: 'arms', label: 'Arms', sort_order: 4 },
  { key: 'legs', label: 'Legs', sort_order: 5 },
  { key: 'core', label: 'Core', sort_order: 6 },
  { key: 'cardio', label: 'Cardio', sort_order: 7 },
]

const ex = (n, name, kind, muscle_group, extra = {}) => ({
  id: `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`,
  user_id: null,
  slug: name.toLowerCase().replace(/ /g, '-'),
  name,
  kind,
  muscle_group,
  allows_added_weight: false,
  archived_at: null,
  created_at: '2026-01-01T00:00:00.000Z',
  cardio_metric: null,
  indoor_option: null,
  ...extra,
})

const EXERCISES = [
  ex(1, 'Bench Press', 'weighted', 'chest'),
  ex(2, 'Incline Dumbbell Press', 'weighted', 'chest'),
  ex(3, 'Barbell Row', 'weighted', 'back'),
  ex(4, 'Pull-Up', 'bodyweight', 'back', { allows_added_weight: true }),
  ex(5, 'Overhead Press', 'weighted', 'shoulders'),
  ex(6, 'Biceps Curl', 'weighted', 'arms'),
  ex(7, 'Squat', 'weighted', 'legs'),
  ex(8, 'Romanian Deadlift', 'weighted', 'legs'),
  ex(9, 'Plank', 'timed', 'core'),
  ex(10, 'Running', 'cardio', 'cardio', { cardio_metric: 'km_pace', indoor_option: 'treadmill' }),
  ex(11, 'Cycling', 'cardio', 'cardio', { cardio_metric: 'km_speed', indoor_option: 'indoor_bike' }),
]
export const EXERCISE_ID = EXERCISES[0].id

const summary = (n, date, title, exercise_names, muscle_groups, set_count, volume_kg, cardio = null) => ({
  id: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`,
  workout_date: date,
  week_start: date >= WEEK_START ? WEEK_START : date >= day(-7) ? day(-7) : day(-14),
  title,
  started_at: `${date}T07:00:00.000Z`,
  finished_at: `${date}T08:00:00.000Z`,
  exercise_count: exercise_names.length,
  set_count,
  volume_kg,
  muscle_groups,
  exercise_names,
  cardio,
})

const SUMMARIES = [
  summary(1, day(1), 'Push day', ['Bench Press', 'Overhead Press'], ['chest', 'shoulders'], 9, 5400),
  summary(2, day(0), 'Run', [], [], 0, 0, [{ exercise_id: EXERCISES[9].id, name: 'Running', metric: 'km_pace', entries: 1, distance_m: 5200, duration_sec: 1680 }]),
  summary(3, day(-3), 'Pull day', ['Barbell Row', 'Pull-Up', 'Biceps Curl'], ['back', 'arms'], 11, 4800),
  summary(4, day(-5), 'Legs', ['Squat', 'Romanian Deadlift'], ['legs'], 8, 7200),
  summary(5, day(-9), 'Push day', ['Bench Press', 'Incline Dumbbell Press'], ['chest'], 8, 5100),
  summary(6, day(-11), 'Pull day', ['Barbell Row', 'Pull-Up'], ['back'], 8, 4300),
]

/** Eight members: enough for two crew columns, a break group and the names-only line. */
const crewRow = (i, username, display_name, counts, extra = {}) => ({
  user_id: `00000000-0000-4000-b000-${String(i).padStart(12, '0')}`,
  username,
  display_name,
  joined_on: '2026-09-01',
  is_me: false,
  shares: true,
  week_counts: counts,
  week_goals: [3, 3, 3, 3],
  week_sets: 20,
  week_lifted_kg: 8200,
  week_prs: 0,
  last_workout_date: day(1),
  prev_workout_date: day(-3),
  week_cardio_sec: [0, 0, 0, 0],
  ...extra,
})

const CREW = [
  crewRow(1, 'mock-user', 'Mock User', [2, 3, 2, 3], { is_me: true, week_prs: 0 }),
  crewRow(2, 'bea-b', 'Bea', [3, 3, 3, 2], { week_prs: 1, week_cardio_sec: [1800, 0, 0, 0] }),
  crewRow(3, 'chris-c', 'Chris', [1, 2, 3, 3]),
  crewRow(4, 'dana-d', 'Dana', [2, 3, 3, 2]),
  crewRow(5, 'eli-e', 'Eli', [0, 1, 2, 1], { last_workout_date: day(-9), prev_workout_date: day(-12) }),
  crewRow(6, 'fay-f', 'Fay', [0, 0, 0, 0], { last_workout_date: day(-40), prev_workout_date: day(-45), week_goals: [2, 2, 2, 2] }),
  crewRow(7, 'gus-g', 'Gus', [0, 0, 0, 0], { last_workout_date: day(-35), prev_workout_date: day(-40) }),
  crewRow(8, 'hana-h', null, null, { shares: null, week_goals: null, week_sets: null, week_lifted_kg: null, week_prs: null, last_workout_date: null, prev_workout_date: null, week_cardio_sec: null }),
]

const MEMBER_DETAIL = {
  shares: true,
  days: [{ date: day(1), workouts: 1, sets: 9, lifted_kg: 5400, muscle_groups: ['chest', 'shoulders'], cardio: [] }],
  muscle_sets: [{ muscle_group: 'chest', sets: 6 }, { muscle_group: 'shoulders', sets: 3 }],
  cardio: [],
  records: [{ date: day(1), pr_type: 'weight', value: 80, reps: 5, previous: 77.5, exercise_name: 'Bench Press', kind: 'weighted', metric: null }],
}

const TRAINING_DAYS = SUMMARIES.map((s) => ({ workout_date: s.workout_date, workout_count: 1, set_count: s.set_count, volume_kg: s.volume_kg, cardio_sec: s.cardio?.[0]?.duration_sec ?? 0 }))
const MUSCLE_SETS = [
  { workout_date: day(1), muscle_group: 'chest', set_count: 6 },
  { workout_date: day(-3), muscle_group: 'back', set_count: 8 },
  { workout_date: day(-5), muscle_group: 'legs', set_count: 8 },
]
const RECORDS = EXERCISES.slice(0, 4).map((e, i) => ({
  exercise_id: e.id,
  session_count: 6 - i,
  last_date: day(-3 - i),
  best_weight_kg: e.kind === 'weighted' ? 60 + i * 5 : null,
  best_weight_reps: e.kind === 'weighted' ? 5 : null,
  best_e1rm_kg: e.kind === 'weighted' ? 70 + i * 5 : null,
  max_reps: e.kind === 'bodyweight' ? 12 : null,
  max_added_kg: null,
  max_added_reps: null,
  max_duration_sec: null,
  max_distance_m: null,
  best_sec_per_km: null,
}))
const RECENT_RECORDS = [{ exercise_id: EXERCISES[0].id, workout_id: SUMMARIES[0].id, workout_date: day(1), pr_type: 'weight', value: 80, reps: 5, previous: 77.5 }]

const TABLES = {
  profiles: [profile],
  exercises: EXERCISES,
  muscle_groups: GROUPS,
  weekly_goals: [{ week_start: '2026-09-07', target: 3 }],
  body_weight_log: [{ measured_on: day(-6), body_weight_kg: 78.4 }, { measured_on: day(-20), body_weight_kg: 79.1 }],
}

const RPCS = {
  workout_summaries: SUMMARIES,
  workout_summaries_between: SUMMARIES,
  crew_overview: CREW,
  crew_member: MEMBER_DETAIL,
  exercise_records: RECORDS,
  training_days: TRAINING_DAYS,
  muscle_group_sets: MUSCLE_SETS,
  recent_records: RECENT_RECORDS,
}

export const MEMBER_USERNAME = 'bea-b'

/** localStorage keys the signed-in app reads at boot. */
export function signedInStorage() {
  return { 'mova.auth': JSON.stringify(fakeSession()), 'mova.profile': JSON.stringify(profile) }
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': '*',
}

/** A draft with two exercises and a few sets, for /workout and /workout/summary. */
export function workoutDraft() {
  const set = (reps, weightKg, n) => ({ reps, weightKg, addedWeightKg: null, durationSec: null, loggedAt: `2026-12-16T08:${String(10 + n).padStart(2, '0')}:00.000Z` })
  const exercise = (e, sets) => ({
    exerciseId: e.id,
    name: e.name,
    kind: e.kind,
    muscleGroup: e.muscle_group,
    allowsAddedWeight: e.allows_added_weight,
    cardioMetric: null,
    indoorOption: null,
    slug: e.slug,
    targetSets: 3,
    restSec: 90,
    last: [],
    lastDate: null,
    pending: null,
    sets,
  })
  return {
    v: 1,
    id: '00000000-0000-4000-c000-000000000001',
    userId: USER_ID,
    startedAt: '2026-12-16T08:00:00.000Z',
    workoutDate: null,
    timeZone: null,
    source: { kind: 'new' },
    updatedAt: '2026-12-16T08:30:00.000Z',
    current: 0,
    rest: null,
    title: '',
    note: '',
    bodyWeightKg: null,
    exercises: [exercise(EXERCISES[0], [set(8, 60, 0), set(8, 60, 1), set(6, 62.5, 2)]), exercise(EXERCISES[4], [set(8, 40, 3), set(7, 40, 4)])],
  }
}

/** Installs the mock backend on a Playwright context. Unknown tables answer with an empty list. */
export async function mockBackend(context) {
  await context.route(`${MOCK_ORIGIN}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const json = (body, status = 200) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) })

    if (url.pathname.startsWith('/auth/v1/')) {
      const session = fakeSession()
      return url.pathname.endsWith('/user') ? json(session.user) : json(session)
    }
    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)/)
    if (rpc) {
      const data = RPCS[rpc[1]]
      return json(data === undefined ? [] : data)
    }
    const table = url.pathname.match(/^\/rest\/v1\/(\w+)/)?.[1]
    if (request.method() !== 'GET' || !table) return json([])
    const rows = TABLES[table] ?? []
    // .maybeSingle() / .single() ask for one object
    if ((request.headers().accept ?? '').includes('vnd.pgrst.object')) {
      return rows[0] ? json(rows[0]) : route.fulfill({ status: 406, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ code: 'PGRST116', message: 'no rows' }) })
    }
    return json(rows)
  })
}
