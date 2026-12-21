import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useShell } from '../../app/ShellContext'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { readCatalogCache } from '../exercises/catalog'
import { useSignedIn } from '../auth/useAuth'
import { GoalCard } from '../goals/GoalCard'
import { goalChange, goalMet, pastWeekNote } from '../goals/goal'
import { peekWorkoutSaved } from '../goals/saveEvent'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { useDraft, totalSets } from '../workouts/draft'
import { discardOutboxItem, flushOutbox, recentUploads, retryItem, useOutbox, type OutboxItem } from '../workouts/outbox'
import { ownExtraWorkouts } from '../workouts/ownPending'
import { durationMinutes, formatVolume } from '../workouts/summary'
import { titleOfRow, useRecentWorkouts, type WorkoutSummaryRow } from '../workouts/useRecentWorkouts'
import { draftTitle } from '../workouts/title'
import { useToday } from '../workouts/useToday'
import { useWeekLock } from '../workouts/useWeekLock'
import { WrappedCard } from '../wrapped/WrappedCard'
import { addDays, isoWeek, relativeDate, weekLabel, weekStartOf, weekdayName } from '../workouts/week'

/** A card that fades and rises in once: the workout that was just saved (F20). */
function EnterOnce({ enter, children }: { enter: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  useGSAP(
    () => {
      if (!enter || !ref.current) return
      gsap.fromTo(
        ref.current,
        reduced ? { opacity: 0 } : { opacity: 0, y: sequence.focus.newCardY },
        { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'transform,opacity' },
      )
    },
    { dependencies: [], scope: ref },
  )
  return <div ref={ref}>{children}</div>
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
  const parts = [relativeDate(row.workout_date, today), `${row.set_count} ${row.set_count === 1 ? 'set' : 'sets'}`]
  if (Number(row.volume_kg) > 0) parts.push(`${formatVolume(Number(row.volume_kg))} kg`)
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

/** Today (spec 06 §4.1): start or resume a workout, recent workouts grouped by week. */
export function TodayPanel() {
  const { openSheet } = useShell()
  const { userId } = useSignedIn()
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
  for (const row of recent.rows) {
    weeks.set(row.week_start, [...(weeks.get(row.week_start) ?? []), { kind: 'saved', row }])
  }
  const sections = [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  // The ring counts saved + queued workouts of this week; the open draft does not count (spec 07 §4.1)
  // Same rule as the Crew row (spec 08 S1): saved + queued + just uploaded, never twice
  const extras = ownExtraWorkouts({ outbox, uploads: recentUploads(), userId, weekStart: thisWeek, serverIds: uploaded, serverAt: recent.fetchedAt })
  const weekCount = recent.rows.filter((r) => r.week_start === thisWeek).length + extras.length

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
    <Button variant="primary" size="l" className="w-full" onClick={() => openSheet('start')}>
      START WORKOUT
    </Button>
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
        <header>
          <p className="type-label text-text-mid">WEEK {isoWeek(today).week}</p>
          <h1 id="title-today" tabIndex={-1} className="type-display-title text-text-hi">
            TODAY
          </h1>
        </header>

        <div className="flex flex-col gap-[var(--stack-gap)] medium:grid medium:grid-cols-[var(--aside-w)_minmax(0,1fr)] medium:items-start medium:gap-[var(--section-gap)]">
          {/* Sticks to the document while the recent list scrolls (no transformed ancestor in static mode) */}
          <div className="flex flex-col gap-[var(--stack-gap)] medium:sticky medium:top-[var(--page-top)]">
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

          <div className="flex flex-col gap-[var(--stack-gap)]">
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
              return (
              <section key={weekStart} className="flex flex-col gap-[var(--stack-gap)]">
                <div>
                <h2 className="type-label flex flex-wrap gap-1 text-text-mid">
                  <span>{sectionLabel(weekStart, thisWeek)} ·</span>
                  <RollingNumber value={entries.length} />
                  <span>{entries.length === 1 ? 'WORKOUT' : 'WORKOUTS'}</span>
                  {met ? <GoalMetMark animate={settled} /> : null}
                </h2>
                {changeNote ? <p className="type-body-s text-text-low">{changeNote}</p> : null}
                </div>
                <div className="card-grid">
                  {entries.map((entry) =>
                    entry.kind === 'queued' ? (
                      <Card key={entry.item.payload.id}>
                        <span className="type-title-s block text-text-hi">{entry.item.title}</span>
                        <span className="type-body-s block text-text-low">
                          {relativeDate(entry.item.payload.workout_date, today)} · {entry.item.meta}
                        </span>
                        <span className="type-label-s mt-1 block text-text-mid">NOT UPLOADED</span>
                      </Card>
                    ) : (
                      <EnterOnce key={entry.row.id} enter={entry.row.id === savedId}>
                        <Card pressable onClick={() => openSheet('workout', entry.row.id)}>
                          <span className="type-title-s block text-text-hi">{titleOfRow(entry.row)}</span>
                          <span className="type-body-s block text-text-low">{cardMeta(entry.row, today, prefs.showTimes)}</span>
                        </Card>
                      </EnterOnce>
                    ),
                  )}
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
