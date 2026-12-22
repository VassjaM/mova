import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { getProgress } from '../../app/pagerProgress'
import { usePanelActive, useShell } from '../../app/ShellContext'
import { whenSplashLeaving } from '../../app/splash'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { LivingBlob, type CheerCue } from '../../components/LivingBlob'
import { RollingNumber } from '../../components/RollingNumber'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { useLayoutTier } from '../../lib/layout'
import { duration, ease, sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { useStickyFit } from '../../lib/useStickyFit'
import { cardioMeta, cardioPartsOfRow } from '../cardio/meta'
import { readCatalogCache } from '../exercises/catalog'
import { useSignedIn } from '../auth/useAuth'
import { useOwnMood } from '../blob/useOwnMood'
import { GoalCard } from '../goals/GoalCard'
import { goalChange, goalMet, pastWeekNote } from '../goals/goal'
import { peekWorkoutSaved, SAVE_EVENT_WINDOW_MS } from '../goals/saveEvent'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { useDraft, totalSets } from '../workouts/draft'
import { discardOutboxItem, flushOutbox, retryItem, useOutbox, type OutboxItem } from '../workouts/outbox'
import { durationMinutes, formatVolume } from '../workouts/summary'
import { titleOfRow, useRecentWorkouts, type WorkoutSummaryRow } from '../workouts/useRecentWorkouts'
import { draftTitle } from '../workouts/title'
import { useToday } from '../workouts/useToday'
import { useWeekCount } from '../workouts/useWeekCount'
import { useWeekLock } from '../workouts/useWeekLock'
import { WrappedCard } from '../wrapped/WrappedCard'
import { addDays, isoWeek, relativeDate, weekLabel, weekStartOf, weekdayName } from '../workouts/week'

/**
 * One workout card of the recent list. A queued card ("NOT UPLOADED") that turns into a saved one keeps its place:
 * the old and the new content crossfade in one grid cell, so the card never jumps (F21b).
 * The wrapper carries the Flip id and stays mounted across the change (same key).
 */
function EntryCard({ entry, today, showTimes, animate, onOpen }: { entry: Entry; today: string; showTimes: boolean; animate: boolean; onOpen: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [prev, setPrev] = useState(entry)
  const [ghost, setGhost] = useState<Entry | null>(null)
  // Adjust state while rendering: remember the old content only when the kind really changed
  if (entry.kind !== prev.kind) {
    setGhost(animate ? prev : null)
    setPrev(entry)
  }

  useGSAP(
    () => {
      const ghostEl = ref.current?.querySelector<HTMLElement>('[data-layer="old"]')
      const nowEl = ref.current?.querySelector<HTMLElement>('[data-layer="new"]')
      if (!ghost || !ghostEl || !nowEl) return
      // Opacity only, so it is identical with reduced motion (spec 10 §10, F21b)
      gsap.fromTo(nowEl, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      gsap.to(ghostEl, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => setGhost(null) })
    },
    { dependencies: [ghost], scope: ref },
  )

  const body = (e: Entry) =>
    e.kind === 'queued' ? (
      <Card>
        <span className="type-title-s block text-text-hi">{e.item.title}</span>
        <span className="type-body-s block text-text-low">
          {relativeDate(e.item.payload.workout_date, today)} · {e.item.meta}
        </span>
        <span className="type-label-s mt-1 block text-text-mid">NOT UPLOADED</span>
      </Card>
    ) : (
      <Card pressable onClick={() => onOpen(e.row.id)}>
        <span className="type-title-s block text-text-hi">{titleOfRow(e.row)}</span>
        <span className="type-body-s block text-text-low">{cardMeta(e.row, today, showTimes)}</span>
      </Card>
    )

  const id = entry.kind === 'queued' ? entry.item.payload.id : entry.row.id
  return (
    <div ref={ref} data-flip-id={id} data-card className="grid">
      {ghost ? (
        <div data-layer="old" aria-hidden="true" inert className="pointer-events-none col-start-1 row-start-1">
          {body(ghost)}
        </div>
      ) : null}
      <div data-layer="new" className="col-start-1 row-start-1">
        {body(entry)}
      </div>
    </div>
  )
}

/** " · GOAL MET" with a chalk check (G6). The text says it; the icon is decoration. Fades in when it appears later. */
function GoalMetMark({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useGSAP(
    () => {
      if (animate && ref.current) gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [], scope: ref },
  )
  return (
    <span ref={ref} className="inline-flex items-center gap-1">
      <span aria-hidden="true">·</span>
      <span>GOAL MET</span>
      <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
      </svg>
    </span>
  )
}

function sectionLabel(weekStart: string, thisWeek: string): string {
  if (weekStart === thisWeek) return 'THIS WEEK'
  if (weekStart === addDays(thisWeek, -7)) return 'LAST WEEK'
  const { week, year } = isoWeek(weekStart)
  return weekStart.slice(0, 4) === thisWeek.slice(0, 4) ? `WEEK ${week}` : `WEEK ${week} · ${year}`
}

function cardMeta(row: WorkoutSummaryRow, today: string, showTimes: boolean): string {
  const parts = [relativeDate(row.workout_date, today)]
  // Sets count strength only; a cardio-only workout shows its distance and time instead (spec 12 §6.3)
  if (row.set_count > 0) parts.push(`${row.set_count} ${row.set_count === 1 ? 'set' : 'sets'}`)
  if (Number(row.volume_kg) > 0) parts.push(`${formatVolume(Number(row.volume_kg))} kg`)
  const cardio = cardioMeta(cardioPartsOfRow(row.cardio), row.set_count === 0)
  if (cardio) parts.push(cardio)
  if (showTimes && row.started_at && row.finished_at) parts.push(`${durationMinutes(row.started_at, row.finished_at)} min`)
  return parts.join(' · ')
}

type Entry = { kind: 'saved'; row: WorkoutSummaryRow } | { kind: 'queued'; item: OutboxItem }

function UploadQueueCard({ userId, items }: { userId: string; items: OutboxItem[] }) {
  const rejected = items.filter((i) => i.status === 'rejected')
  const pending = items.length - rejected.length
  if (items.length === 0) return null
  const locked = rejected.length > 0 && rejected.every((i) => i.error === 'week_locked')
  return (
    <Card>
      <div className="flex flex-col gap-3">
        {pending > 0 ? (
          <div className="flex flex-col gap-1">
            <p className="type-title-s text-text-hi">
              {pending} {pending === 1 ? 'workout waiting' : 'workouts waiting'} to upload
            </p>
            <p className="type-body-s text-text-low">It uploads by itself when you're online.</p>
            <div>
              <Button variant="secondary" size="s" onClick={() => void flushOutbox(userId)}>
                TRY NOW
              </Button>
            </div>
          </div>
        ) : null}
        {rejected.length > 0 ? (
          <div className="flex flex-col gap-1">
            <p className="type-title-s text-text-hi">
              {rejected.length} {rejected.length === 1 ? 'workout' : 'workouts'} couldn't be saved
            </p>
            {locked ? <p className="type-body-s text-text-low">Its week closed too long ago to upload it.</p> : null}
            <div className="flex flex-wrap gap-2">
              {locked ? null : (
                <Button variant="secondary" size="s" onClick={() => rejected.forEach((i) => void retryItem(i.payload.id))}>
                  TRY AGAIN
                </Button>
              )}
              <ArmedButton label="DISCARD" armedLabel="TAP AGAIN TO DISCARD" onConfirm={() => rejected.forEach((i) => discardOutboxItem(i.payload.id))} />
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  )
}

// Saved workouts whose arrival (F20) already played, so a router-state replay never animates twice
const playedInserts = new Set<string>()
// Saves whose blob cheer (BL7) already ran, so a remount of Today inside the event window never cheers twice
const playedCheers = new Set<string>()

/** Today (spec 06 §4.1): start or resume a workout, recent workouts grouped by week. */
export function TodayPanel() {
  const { openSheet, sheetOpen } = useShell()
  const active = usePanelActive('today')
  const reduced = useReducedMotion()
  const { userId, profile } = useSignedIn()
  const navigate = useNavigate()
  const location = useLocation()
  const prefs = usePrefs()
  const draft = useDraft(userId)
  const lock = useWeekLock(draft)
  const outbox = useOutbox().filter((i) => i.userId === userId)
  const recent = useRecentWorkouts(userId)
  // Router state only drives the card entrance (harmless on replay); the goal celebration uses the one-shot event
  const savedId = (location.state as { savedId?: string } | null)?.savedId
  // Not cleared here: the goal ring consumes it once G3 played, and it expires on its own
  const [saveEvent] = useState(peekWorkoutSaved)
  const goals = useWeeklyGoal(userId)
  // Wide tiers: the left column sticks only while it fits in the window (spec 15 T1); the blob is bigger on desktops (T2)
  const tier = useLayoutTier()
  const asideRef = useRef<HTMLDivElement>(null)
  useStickyFit(asideRef)

  // ---------- F20 / F21: cards arrive and leave with a Flip (spec 10 §6) ----------
  const listRef = useRef<HTMLDivElement>(null)
  // State captured just before a DOM change; the layout effect below plays it after the commit
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null)
  const insertRef = useRef<string | null>(null)
  // Until its entrance starts, the saved card is not rendered (no flash at its final place)
  const [pendingInsert, setPendingInsert] = useState<string | null>(() => (savedId && !playedInserts.has(savedId) && !outbox.some((i) => i.payload.id === savedId) ? savedId : null))
  const insertPresent = pendingInsert !== null && recent.rows.some((r) => r.id === pendingInsert)
  // Bumped whenever a Flip or entrance is prepared, so the play effect below runs (useGSAP without dependencies runs only once)
  const [flipTick, setFlipTick] = useState(0)
  // A workout saved offline is already on screen as a queued card; its upload later swaps in place (F21b), never F20
  if (pendingInsert && !insertPresent && outbox.some((i) => i.payload.id === pendingInsert)) {
    playedInserts.add(pendingInsert)
    setPendingInsert(null)
  }
  useEffect(() => {
    if (!pendingInsert || !insertPresent) return
    let raf2 = 0
    // Two frames: the list without the new card is painted first
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const root = listRef.current
        const anchor = root?.querySelector<HTMLElement>('[data-card]') ?? root
        // Skip rules: an unseen animation is skipped, not delayed (final state instead)
        const visible = active && Number.isInteger(getProgress()) && !!anchor && anchor.getBoundingClientRect().top < window.innerHeight
        playedInserts.add(pendingInsert)
        if (visible && root) {
          insertRef.current = pendingInsert
          if (!reduced) flipStateRef.current = Flip.getState(root.querySelectorAll('[data-flip-id]'))
        }
        setPendingInsert(null)
        setFlipTick((n) => n + 1)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [pendingInsert, insertPresent, active, reduced])

  // A deleted row stays rendered (leaving) until the sheet is gone, fades out, then the rest moves up (F21)
  const [prevRows, setPrevRows] = useState(recent.rows)
  const [leaving, setLeaving] = useState<{ row: WorkoutSummaryRow; index: number } | null>(null)
  if (recent.rows !== prevRows) {
    setPrevRows(recent.rows)
    const gone = prevRows.filter((r) => !recent.rows.some((x) => x.id === r.id))
    const added = recent.rows.some((r) => !prevRows.some((x) => x.id === r.id))
    // Exactly one row gone and none new = a delete. A new list instantly finishes a running leave.
    setLeaving(gone.length === 1 && !added && active && Number.isInteger(getProgress()) ? { row: gone[0], index: prevRows.indexOf(gone[0]) } : null)
  }
  const leavingId = leaving?.row.id
  // The running leave fade, so a list that finishes the leave early cannot strand its card at opacity 0
  const leaveRef = useRef<{ tween: gsap.core.Tween; targets: gsap.TweenTarget } | null>(null)
  useGSAP(
    () => {
      if (!leaving) {
        if (leaveRef.current) {
          leaveRef.current.tween.kill()
          gsap.set(leaveRef.current.targets, { clearProps: 'opacity' })
          leaveRef.current = null
        }
        return
      }
      if (sheetOpen) return
      const root = listRef.current
      const card = root?.querySelector<HTMLElement>(`[data-flip-id="${leaving.row.id}"]`)
      const rect = card?.getBoundingClientRect()
      if (!root || !card || !rect || rect.bottom < 0 || rect.top > window.innerHeight) {
        queueMicrotask(() => setLeaving(null)) // not visible: final state
        return
      }
      const section = card.closest('section')
      const emptied = section?.querySelectorAll('[data-card]').length === 1
      const header = emptied ? section?.querySelector<HTMLElement>('[data-header]') : null
      const targets = header ? [card, header] : card
      const tween = gsap.to(targets, {
        opacity: 0,
        duration: duration.fast,
        ease: ease.snappy,
        onComplete: () => {
          leaveRef.current = null
          if (!reduced) flipStateRef.current = Flip.getState(root.querySelectorAll('[data-flip-id]'))
          setLeaving(null)
          setFlipTick((n) => n + 1)
        },
      })
      leaveRef.current = { tween, targets }
    },
    { dependencies: [leavingId, sheetOpen], scope: listRef },
  )

  // After the commit that follows flipTick: play what the steps above prepared (entrance of the new card, Flip of the others)
  useGSAP(
    () => {
      const root = listRef.current
      const state = flipStateRef.current
      const insertId = insertRef.current
      if (!root || (!state && !insertId)) return
      flipStateRef.current = null
      insertRef.current = null
      let insertCard: HTMLElement | null = null
      let insertHeader: HTMLElement | null = null
      if (insertId) {
        const card = root.querySelector<HTMLElement>(`[data-flip-id="${insertId}"]`)
        const section = card?.closest('section')
        const header = section?.querySelectorAll('[data-card]').length === 1 ? section.querySelector<HTMLElement>('[data-header]') : null
        insertCard = card ?? null
        insertHeader = header ?? null
        if (card && reduced) {
          gsap.fromTo(header ? [card, header] : card, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
        } else if (card) {
          gsap.fromTo(card, { opacity: 0, y: sequence.focus.newCardY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy, clearProps: 'opacity,transform' })
          // A new week section: its header fades in with the card (opacity only)
          if (header) gsap.fromTo(header, { opacity: 0 }, { opacity: 1, duration: duration.base, ease: ease.snappy, clearProps: 'opacity' })
        }
      }
      // Never while the pager is between two panels (spec 10 §6.3)
      if (state && !reduced && Number.isInteger(getProgress())) {
        // Not the entering card or its header: Flip would record their fade-in start values and restore them when it ends
        const entering = new Set<Element | null>([insertCard, insertHeader])
        const targets = [...root.querySelectorAll('[data-flip-id]')].filter((el) => !entering.has(el))
        Flip.from(state, { targets, duration: duration.base, ease: ease.soft })
      }
    },
    { dependencies: [flipTick], scope: listRef },
  )

  const today = useToday()
  const thisWeek = weekStartOf(today)
  // Headers only animate their GOAL MET mark once the first render is over
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 1000)
    return () => window.clearTimeout(timer)
  }, [])

  // Weeks newest first; not-yet-uploaded workouts first inside a week
  const weeks = new Map<string, Entry[]>()
  // A queued item that the server list already has (lost response, retry pending) must not count twice
  const uploaded = new Set(recent.rows.map((r) => r.id))
  for (const item of outbox.filter((i) => i.status === 'pending' && !uploaded.has(i.payload.id))) {
    weeks.set(item.weekStart, [...(weeks.get(item.weekStart) ?? []), { kind: 'queued', item }])
  }
  // A leaving row is rendered at its old place until its fade has played (F21)
  const listRows = leaving ? [...recent.rows.slice(0, leaving.index), leaving.row, ...recent.rows.slice(leaving.index)] : recent.rows
  for (const row of listRows) {
    weeks.set(row.week_start, [...(weeks.get(row.week_start) ?? []), { kind: 'saved', row }])
  }
  const sections = [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  // The ring counts saved + queued workouts of this week; the open draft does not count (spec 07 §4.1). Same hook as the blob mood (spec 16)
  const weekCount = useWeekCount(userId, recent)

  // ---------- Own blob (spec 16 section 4.1): mood from the same data as the ring, BL7 cheer once after a save ----------
  const mood = useOwnMood(userId, recent)
  const [cheer, setCheer] = useState<CheerCue | null>(null)
  const goal = goals.goalOf(thisWeek)
  // What the cheer needs at the moment the splash lets go (not at mount)
  const latest = useRef({ active, reached: false })
  useEffect(() => {
    latest.current = { active, reached: goal !== null && weekCount >= goal && saveEvent?.week === thisWeek }
  })
  useEffect(() => {
    if (!saveEvent || playedCheers.has(saveEvent.id) || Date.now() - saveEvent.at > SAVE_EVENT_WINDOW_MS) return
    let cancelled = false
    void whenSplashLeaving().then(() => {
      if (cancelled) return
      playedCheers.add(saveEvent.id)
      // Skipped, not delayed, when Today is not the visible tab (spec 10 skip rule)
      if (!latest.current.active) return
      // With the gold ring burst (G3 starts after the ring has landed) when this save reached the goal, else with the card's arrival
      setCheer({ delay: latest.current.reached ? duration.emphasis + sequence.ring.mountDelay : 0 })
    })
    return () => {
      cancelled = true
    }
  }, [saveEvent])

  const resumeLine = (() => {
    if (!draft) return ''
    const ex = draft.exercises[Math.min(draft.current, draft.exercises.length - 1)]
    const parts = [ex ? ex.name : 'No exercises yet']
    if (draft.exercises.length > 0) parts.push(`${draft.current + 1} of ${draft.exercises.length}`)
    parts.push(`${totalSets(draft)} sets`)
    let line = parts.join(' · ')
    if (draft.workoutDate && draft.workoutDate !== today) line = `Started ${weekdayName(draft.workoutDate)} · ${line}`
    if (draft.workoutDate && addDays(weekStartOf(draft.workoutDate), 6) === today) line += ' · Week closes tonight'
    return line
  })()

  const cta = !draft ? (
    <div className="flex flex-col gap-2">
      <Button variant="primary" size="l" className="w-full" onClick={() => openSheet('start')}>
        START WORKOUT
      </Button>
      <Button variant="secondary" size="m" className="w-full" onClick={() => openSheet('cardio')}>
        LOG CARDIO
      </Button>
    </div>
  ) : lock === 'open' ? (
    <div className="flex flex-col gap-2">
      <Button variant="primary" size="l" className="w-full" onClick={() => navigate('/workout', { state: { inApp: true } })}>
        RESUME WORKOUT
      </Button>
      <p className="type-body-s text-text-mid">{resumeLine}</p>
    </div>
  ) : (
    <Card>
      <div className="flex flex-col gap-2">
        <p className="type-label text-text-mid">UNFINISHED WORKOUT</p>
        <p className="type-title-s text-text-hi">{draftTitle(draft, readCatalogCache(userId)?.groups ?? [])}</p>
        <p className="type-body-s text-text-low">{totalSets(draft)} sets</p>
        <p className="type-body-s text-text-mid">
          {lock === 'tooLate'
            ? `${weekLabel(draft.workoutDate ?? today)} closed more than a week ago. You can only discard it.`
            : `${weekLabel(draft.workoutDate ?? today)} is closed. You can save what you logged or discard it.`}
        </p>
        <Button variant="primary" size="l" className="w-full" onClick={() => navigate('/workout/summary', { state: { inApp: true } })}>
          {lock === 'tooLate' ? 'REVIEW' : 'REVIEW AND SAVE'}
        </Button>
      </div>
    </Card>
  )

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--stack-gap)]">
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="type-label text-text-mid">WEEK {isoWeek(today).week}</p>
            <h1 id="title-today" tabIndex={-1} className="type-display-title text-text-hi">
              TODAY
            </h1>
          </div>
          {/* The blob never makes the header taller: its cell stretches to the text and the blob (64 px, 96 px on desktops) is centred in it (spec 16 Q1, spec 15 T2) */}
          <div className="relative w-16 shrink-0 self-stretch expanded:w-24">
            <div className="absolute right-0 top-1/2 -translate-y-1/2">
              <LivingBlob username={profile.username} size={tier === 'expanded' ? 'xl' : 'hero'} mood={mood} label="Your blob" panel="today" own cheer={cheer} />
            </div>
          </div>
        </header>

        <div className="flex flex-col gap-[var(--stack-gap)] medium:grid medium:grid-cols-[var(--aside-w)_minmax(0,1fr)] medium:items-start medium:gap-[var(--section-gap)]">
          {/* Sticks to the document while the recent list scrolls, only when it fits the window (useStickyFit; no transformed ancestor in static mode) */}
          <div ref={asideRef} className="flex flex-col gap-[var(--stack-gap)] medium:data-sticky-fits:sticky medium:data-sticky-fits:top-(--page-top)">
            {goals.known ? (
              <GoalCard
                userId={userId}
                count={weekCount}
                countSettled={recent.fresh && !recent.stale}
                goal={goals.goalOf(thisWeek)}
                change={goalChange(goals.rows, thisWeek)}
                thisWeek={thisWeek}
                saveEvent={saveEvent}
                onOpen={() => openSheet('goal')}
              />
            ) : null}
            <UploadQueueCard userId={userId} items={outbox} />
            {cta}
            {/* Below START WORKOUT, only 1 Dec - 31 Jan (spec 09 §6.5) */}
            <WrappedCard userId={userId} />
          </div>

          <div ref={listRef} className="flex flex-col gap-[var(--stack-gap)]">
            <div className="mt-[var(--section-gap)] flex items-center justify-between gap-3 medium:mt-0">
              <h2 className="type-display-s text-text-hi">RECENT</h2>
              <Button variant="ghost" size="s" onClick={() => openSheet('calendar')}>
                CALENDAR
              </Button>
            </div>

            {recent.status === 'loading' && sections.length === 0 ? (
              <div className="card-grid" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-20 rounded-l bg-surface-1" />
                ))}
              </div>
            ) : null}

            {recent.status === 'error' && sections.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="type-body-m text-text-mid">Couldn't load your workouts.</p>
                <Button variant="secondary" size="m" onClick={recent.retry}>
                  TRY AGAIN
                </Button>
              </div>
            ) : null}

            {recent.status === 'ready' && sections.length === 0 ? (
              <p className="type-body-m text-text-mid">No workouts yet. Your first one starts with the button above.</p>
            ) : null}

            {recent.stale && sections.length > 0 ? <p className="type-body-s text-text-low">Showing saved copy.</p> : null}

            {sections.map(([weekStart, entries]) => {
              const met = goalMet(entries.length, goals.goalOf(weekStart))
              // The current week shows its goal change in the ring card; past weeks get a line here
              const changeNote = weekStart === thisWeek ? null : pastWeekNote(goalChange(goals.rows, weekStart))
              // The saved card waits (not rendered) until its entrance starts (F20); its new section waits with it
              const visibleEntries = entries.filter((e) => !(e.kind === 'saved' && e.row.id === pendingInsert))
              if (visibleEntries.length === 0) return null
              return (
                <section key={weekStart} className="flex flex-col gap-[var(--stack-gap)]">
                  <div data-header data-flip-id={`header-${weekStart}`}>
                    <h2 className="type-label flex flex-wrap gap-1 text-text-mid">
                      <span>{sectionLabel(weekStart, thisWeek)} ·</span>
                      <RollingNumber value={entries.length} />
                      <span>{entries.length === 1 ? 'WORKOUT' : 'WORKOUTS'}</span>
                      {met ? <GoalMetMark animate={settled} /> : null}
                    </h2>
                    {changeNote ? <p className="type-body-s text-text-low">{changeNote}</p> : null}
                  </div>
                  <div className="card-grid">
                    {visibleEntries.map((entry) => (
                      <EntryCard
                        key={entry.kind === 'queued' ? entry.item.payload.id : entry.row.id}
                        entry={entry}
                        today={today}
                        showTimes={prefs.showTimes}
                        animate={active && Number.isInteger(getProgress())}
                        onOpen={(id) => openSheet('workout', id)}
                      />
                    ))}
                  </div>
                </section>
              )
            })}

            {recent.hasMore ? (
              <div>
                <Button variant="secondary" size="m" loading={recent.loadingMore} onClick={recent.loadMore}>
                  SHOW MORE
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
