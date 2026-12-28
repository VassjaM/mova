import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { CrewBreakGroup } from '../crew/CrewBreakGroup'
import { CrewIntroCard } from '../crew/CrewIntroCard'
import { CrewNamesOnly } from '../crew/CrewNamesOnly'
import { CrewRow } from '../crew/CrewRow'
import { CrewTotals, type CrewMoment } from '../crew/CrewTotals'
import { DaysBlock, MuscleBlock, RecordsBlock, ThisWeekBlock, WeeksBlock } from '../crew/MemberBlocks'
import { PrivateLine } from '../crew/PrivateLine'
import { crewTotals, everyoneMet, isResting, sortMembers, sortNamesOnly, tagFor, type CrewRow as Row, type CrewTag } from '../crew/crew'
import type { CrewDay, CrewRecord } from '../crew/crewMember'
import { addDays, weekStartOf } from '../workouts/week'
import { Caption, Note, Section } from './Section'

// Local fake data only (spec 08 §11): nothing here touches the network or storage.
const TODAY = '2026-12-21' // a Monday
const WEEK = weekStartOf(TODAY)

/** Week arrays newest first, padded to 12 entries. */
const arr = (head: (number | null)[], fill: number | null): (number | null)[] => [...head, ...Array.from({ length: 12 - head.length }, () => fill)]

function fake(username: string, patch: Partial<Row> = {}): Row {
  return {
    user_id: `id-${username}`,
    username,
    display_name: username.charAt(0).toUpperCase() + username.slice(1),
    joined_on: '2026-09-01',
    is_me: false,
    shares: true,
    week_counts: arr([0], 0),
    week_goals: arr([3], 3),
    week_sets: 0,
    week_lifted_kg: 0,
    week_prs: 0,
    last_workout_date: null,
    prev_workout_date: null,
    week_cardio_sec: arr([0], 0),
    ...patch,
  }
}

const FAKE_ROWS: Row[] = [
  fake('me', { is_me: true, display_name: 'Me', week_counts: arr([2, 3, 2], 3), week_sets: 36, week_lifted_kg: 8420, last_workout_date: '2026-12-20', prev_workout_date: '2026-12-17' }),
  fake('bea', { week_counts: arr([3, 3, 3, 3], 3), week_sets: 54, week_lifted_kg: 11820, week_prs: 1, week_cardio_sec: arr([5700, 3600], 0), last_workout_date: '2026-12-21', prev_workout_date: '2026-12-18' }),
  fake('alex', { display_name: 'Alexandrina-Bartholomew Longname', week_counts: arr([1, 4, 3], 3), week_goals: arr([4], 4), week_sets: 18, week_lifted_kg: 4250, last_workout_date: '2026-12-20' }),
  fake('chris', { week_counts: arr([2], 1), week_goals: arr([null], null), week_sets: 20, week_lifted_kg: 3100, last_workout_date: '2026-12-17' }),
  fake('dana', { joined_on: '2026-12-15', week_counts: arr([0], null), week_goals: arr([null], null) }),
  fake('eli', { week_counts: arr([1, 0, 0], 2), week_sets: 12, week_lifted_kg: 1500, last_workout_date: '2026-12-21', prev_workout_date: '2026-11-20' }),
  fake('fay', { week_counts: arr([4, 3, 3, 3], 3), week_sets: 60, week_lifted_kg: 9000, last_workout_date: '2026-12-14' }),
  fake('gus', { week_counts: arr([0], 0), last_workout_date: '2026-11-01' }),
  fake('hal', { week_counts: arr([0], 0), last_workout_date: null }),
  fake('ana', { shares: false, week_counts: null, week_goals: null, week_sets: null, week_lifted_kg: null, week_prs: null, week_cardio_sec: null }),
  fake('ben', { shares: false, week_counts: null, week_goals: null, week_sets: null, week_lifted_kg: null, week_prs: null }),
]

interface Case {
  name: string
  ok: boolean
}

/** Table checker for crew.ts (spec 08 §9.2): fake rows in, tags / order / totals out. */
function checks(): Case[] {
  const tag = (r: Row): CrewTag | null => tagFor(r, TODAY, WEEK)
  const byName = (name: string) => FAKE_ROWS.find((r) => r.username === name) as Row
  const sorted = sortMembers(FAKE_ROWS, TODAY, WEEK)
  const added = FAKE_ROWS.map((r) => (r.username === 'chris' ? { ...r, last_workout_date: '2026-12-21' } : r))
  const restored = FAKE_ROWS.map((r) => (r.username === 'chris' ? { ...r, last_workout_date: '2026-12-17' } : r))
  const ids = (s: ReturnType<typeof sortMembers>) => s.active.map((r) => r.username).join(',')
  const met = [fake('a', { week_counts: arr([3], 3) }), fake('b', { week_counts: arr([4], 3) })]
  return [
    { name: 'PR beats everything else', ok: tag(byName('bea')) === 'PR' },
    { name: 'BACK AT IT: first workout after 2+ empty weeks', ok: tag(byName('eli')) === 'BACK AT IT' },
    { name: 'ON FIRE: goal met in each of the last 3 full weeks', ok: tag(byName('fay')) === 'ON FIRE' },
    { name: 'NEW: joined in the last 14 days', ok: tag(byName('dana')) === 'NEW' },
    { name: 'No tag without a reason', ok: tag(byName('chris')) === null },
    { name: 'You are sorted like everyone else (not pinned)', ok: sorted.active[0]?.username === 'bea' && sorted.active[1]?.username === 'eli' && sorted.active.some((r) => r.is_me) },
    { name: 'Never trained sorts last among active rows', ok: sorted.active.at(-1)?.username === 'hal' || isResting(byName('hal'), TODAY, WEEK) },
    { name: 'Resting: no workout in 3 full weeks and not new (you included)', ok: sorted.resting.map((r) => r.username).join(',') === 'gus,hal' },
    { name: 'Boundary: weekStart - 21 is not resting, weekStart - 22 is', ok: !isResting(fake('x', { last_workout_date: addDays(WEEK, -21) }), TODAY, WEEK) && isResting(fake('x', { last_workout_date: addDays(WEEK, -22) }), TODAY, WEEK) },
    { name: 'Private members are listed apart, alphabetical', ok: sorted.hidden.map((r) => r.username).join(',') === 'ana,ben' },
    { name: 'Log then delete restores the exact order', ok: ids(sortMembers(restored, TODAY, WEEK)) === ids(sorted) && ids(sortMembers(added, TODAY, WEEK)) !== ids(sorted) },
    { name: 'Totals ignore private members', ok: crewTotals(FAKE_ROWS).workouts === crewTotals(FAKE_ROWS.filter((r) => r.shares)).workouts },
    { name: 'Everyone met: needs 2+ members with a goal, all met', ok: everyoneMet(met) && !everyoneMet([met[0] as Row]) && !everyoneMet([met[0] as Row, fake('c', { week_counts: arr([1], 3) })]) },
    { name: 'Names-only order is alphabetical', ok: sortNamesOnly(FAKE_ROWS)[0]?.username === 'alex' },
  ]
}

const FAKE_DAYS: CrewDay[] = [
  { date: '2026-12-15', workouts: 1, sets: 18, liftedKg: 4250, muscleGroups: ['chest', 'triceps'], cardio: [{ exerciseName: 'Running', metric: 'km_pace', entries: 1, distanceM: 5200, durationSec: 1710 }] },
  { date: '2026-12-17', workouts: 2, sets: 9, liftedKg: 0, muscleGroups: ['core'], cardio: [] },
  { date: '2026-12-18', workouts: 1, sets: 0, liftedKg: 0, muscleGroups: [], cardio: [{ exerciseName: 'Running', metric: 'km_pace', entries: 1, distanceM: 5200, durationSec: 1710 }] },
]
const FAKE_RECORDS: CrewRecord[] = [
  { exerciseName: 'Bench press', kind: 'weighted', metric: null, date: '2026-12-19', prType: 'weight', value: 70, reps: 5, previous: 67.5 },
  { exerciseName: 'Running', kind: 'cardio', metric: 'km_pace', date: '2026-12-19', prType: 'distance', value: 12100, reps: null, previous: 10000 },
  { exerciseName: 'Plank', kind: 'timed', metric: null, date: '2026-12-18', prType: 'duration', value: 90, reps: null, previous: 60 },
  { exerciseName: null, kind: 'bodyweight', metric: null, date: '2026-12-08', prType: 'reps', value: 12, reps: null, previous: 10 },
]
const groupLabel = (key: string): string => key.charAt(0).toUpperCase() + key.slice(1)

export function CrewSection() {
  const [rows, setRows] = useState(FAKE_ROWS)
  const [replay, setReplay] = useState(0)
  const [breakOpen, setBreakOpen] = useState(false)
  const [moment, setMoment] = useState<CrewMoment>('off')
  const [momentKey, setMomentKey] = useState(0)
  const [sharing, setSharing] = useState(true)
  const listRef = useRef<HTMLUListElement>(null)
  const flipState = useRef<Flip.FlipState | null>(null)
  // Reduced motion: ids of rows that moved; they crossfade instead of travelling
  const movedIds = useRef<string[]>([])
  const reduced = useReducedMotion()
  const [tagOverride, setTagOverride] = useState<CrewTag | null>(null)

  const sorted = useMemo(() => sortMembers(rows, TODAY, WEEK), [rows])
  const results = useMemo(() => checks(), [])
  const totals = useMemo(() => crewTotals(rows), [rows])

  // Record the current positions, apply the change, and let the layout effect below play it (one Flip per change)
  const applyWithFlip = (change: () => void) => {
    const items = gsap.utils.toArray<HTMLElement>('[data-dev-flip]', listRef.current ?? undefined)
    flipState.current = Flip.getState(items)
    movedIds.current = items.map((el) => el.dataset.flipId ?? '')
    change()
  }

  // CW2 replay: new random dates and counts; the rows Flip to their new places
  const shuffle = () =>
    applyWithFlip(() =>
      setRows((current) =>
        current.map((r) => {
          if (r.shares !== true) return r
          const day = Math.floor(Math.random() * 7)
          const counts = [...(r.week_counts ?? [])]
          counts[0] = Math.floor(Math.random() * 5)
          return { ...r, last_workout_date: addDays(WEEK, -day), week_counts: counts }
        }),
      ),
    )

  // CW2 refined: a row that leaves fades out in place first, then the rest Flips (or jumps, reduced)
  const removeRow = () => {
    const victim = sorted.active.find((r) => !r.is_me)
    const el = victim ? listRef.current?.querySelector<HTMLElement>(`[data-flip-id="${victim.user_id}"]`) : null
    if (!victim || !el) return
    gsap.to(el, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => applyWithFlip(() => setRows((current) => current.filter((r) => r.user_id !== victim.user_id))) })
  }

  useLayoutEffect(() => {
    const state = flipState.current
    flipState.current = null
    if (!state) return
    if (reduced) {
      const els = gsap.utils.toArray<HTMLElement>('[data-dev-flip]', listRef.current ?? undefined).filter((el) => movedIds.current.indexOf(el.dataset.flipId ?? '') !== gsap.utils.toArray('[data-dev-flip]', listRef.current ?? undefined).indexOf(el))
      if (els.length) gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      return
    }
    Flip.from(state, { duration: duration.base, ease: ease.soft, targets: '[data-dev-flip]' })
  })

  // CW1 replay: the same entrance values as the panel
  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-dev-flip]', listRef.current ?? undefined)
      const { rowY, rowDelays, totalsAfter } = sequence.crew
      // Reduced motion: opacity only (spec 08 CW1)
      if (reduced) return void gsap.fromTo(items, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      items.forEach((el, i) =>
        gsap.fromTo(el, { opacity: 0, y: rowY }, { opacity: 1, y: 0, duration: duration.base, delay: totalsAfter + (rowDelays[Math.min(i, rowDelays.length - 1)] ?? 0), ease: ease.snappy, clearProps: 'opacity,transform' }),
      )
    },
    { dependencies: [replay, reduced], scope: listRef, revertOnUpdate: false },
  )

  return (
    <Section id="crew" title="Crew">
      <Caption>crew.ts checker (fake rows in, rules out)</Caption>
      <ul className="flex flex-col gap-1">
        {results.map((c) => (
          <li key={c.name} className="type-body-s tabular text-text-hi">
            {c.ok ? 'PASS' : 'FAIL'} · {c.name}
          </li>
        ))}
      </ul>
      <Note>
        Tags: {FAKE_ROWS.map((r) => `${r.username}=${tagFor(r, TODAY, WEEK) ?? '-'}`).join(' · ')}
      </Note>
      <Note>Order: {sorted.active.map((r) => r.username).join(', ')} | break: {sorted.resting.map((r) => r.username).join(', ')}</Note>

      <Caption>Rows in every state (CW1 and CW2 replays)</Caption>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="s" onClick={() => setReplay((n) => n + 1)}>
          REPLAY CW1
        </Button>
        <Button variant="secondary" size="s" onClick={shuffle}>
          SHUFFLE (CW2)
        </Button>
        <Button variant="secondary" size="s" onClick={removeRow}>
          REMOVE ROW (CW2)
        </Button>
        <Button variant="secondary" size="s" onClick={() => setTagOverride((t) => (t === null ? 'PR' : t === 'PR' ? 'NEW' : null))}>
          CHANGE TAG (CW3)
        </Button>
        <Button variant="ghost" size="s" onClick={() => { setRows(FAKE_ROWS); setTagOverride(null) }}>
          RESET
        </Button>
      </div>
      <ul ref={listRef} key={replay} className="card-grid">
        {sorted.active.map((row) => (
          <li key={row.user_id} data-dev-flip data-flip-id={row.user_id}>
            <CrewRow row={row} today={TODAY} tag={row.username === 'chris' ? tagOverride : tagFor(row, TODAY, WEEK)} showCounts ringReady animate onOpen={() => undefined} />
          </li>
        ))}
      </ul>

      <Caption>Taking a break (CW4) and the private line</Caption>
      <CrewBreakGroup rows={sorted.resting} open={breakOpen} onToggle={() => setBreakOpen((o) => !o)} onOpenMember={() => undefined} />
      <PrivateLine rows={sorted.hidden} />

      <Caption>Totals: normal, Monday, everyone met (CW6 / CW6b)</Caption>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="s"
          onClick={() => {
            // Fresh instance starts "off", then flips to "play": the goals line and the gold line crossfade
            setMoment('off')
            setMomentKey((k) => k + 1)
            window.setTimeout(() => setMoment('play'), 60)
          }}
        >
          PLAY CW6
        </Button>
        <Button variant="secondary" size="s" onClick={() => setMoment('off')}>
          CW6b (STOPS HOLDING)
        </Button>
        <Button variant="ghost" size="s" onClick={() => setMoment('static')}>
          STATIC GOLD
        </Button>
      </div>
      <CrewTotals key={momentKey} totals={totals} moment={moment} counted animate />
      <CrewTotals
        totals={{ workouts: 0, sets: 0, liftedKg: 0, goalsMet: 0, lastWeekWorkouts: 17, lastWeekGoalsMet: 5, cardioSec: 0, lastWeekCardioSec: 14_400 }}
        moment="off"
        counted
        animate
      />

      <Caption>Intro card and names-only view</Caption>
      <CrewIntroCard onDismiss={() => undefined} onSettings={() => undefined} />
      <Button variant="secondary" size="s" onClick={() => setSharing((s) => !s)}>
        {sharing ? 'SHOW NAMES-ONLY VIEW' : 'HIDE NAMES-ONLY VIEW'}
      </Button>
      {sharing ? null : <CrewNamesOnly rows={sortNamesOnly(rows)} onOpenSelf={() => undefined} onSettings={() => undefined} />}

      <Caption>Member sheet blocks with fake detail (CW7)</Caption>
      <div className="flex flex-col gap-[var(--section-gap)] rounded-l bg-surface-1 p-4">
        <ThisWeekBlock row={rows.find((r) => r.username === 'bea') as Row} />
        <DaysBlock days={FAKE_DAYS} groupLabel={groupLabel} />
        <WeeksBlock row={rows.find((r) => r.username === 'bea') as Row} weekStart={WEEK} />
        <MuscleBlock sets={[{ muscleGroup: 'chest', sets: 9 }, { muscleGroup: null, sets: 2 }]} groupLabel={groupLabel} />
        <RecordsBlock records={FAKE_RECORDS} today={TODAY} />
        <p className="type-body-m text-text-mid">Ana keeps training private.</p>
        <p className="type-body-s text-text-mid">Your crew sees only your name and avatar right now.</p>
      </div>
    </Section>
  )
}
