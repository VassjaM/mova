import { useEffect, useMemo, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { formatNumber } from '../../lib/format'
import { formatDistance, formatEntryTime } from '../cardio/format'
import { fetchArchivedExercises } from '../exercises/catalog'
import type { CatalogExercise } from '../exercises/types'
import { useCatalog } from '../exercises/useCatalog'
import { relativeDate } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import type { Bests } from './records'
import { useRecords } from './useRecords'

const sessionsText = (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`

/** "14 sessions · best 102.5 × 3" by kind (spec 07 §4.3). */
function metaOf(exercise: CatalogExercise, bests: Bests | undefined): string {
  if (!bests || bests.sessionCount === 0) return 'Not done yet'
  const parts = [sessionsText(bests.sessionCount)]
  if (exercise.kind === 'weighted' && bests.weightKg !== null) parts.push(`best ${formatNumber(bests.weightKg)} × ${bests.weightReps ?? 0}`)
  else if (exercise.kind === 'timed' && bests.durationSec !== null) parts.push(`best ${formatEntryTime(bests.durationSec)}`)
  else if (exercise.kind === 'cardio') {
    const metric = exercise.cardioMetric ?? 'time'
    if (metric !== 'time' && bests.distanceM) parts.push(`longest ${formatDistance(bests.distanceM, metric)}`)
    else if (bests.durationSec !== null) parts.push(`longest ${formatEntryTime(bests.durationSec)}`)
  }
  else if (exercise.kind === 'bodyweight') {
    if (bests.addedKg !== null && bests.addedKg > 0) parts.push(`best +${formatNumber(bests.addedKg)} kg × ${bests.addedReps ?? 0}`)
    else if (bests.reps !== null) parts.push(`best ${bests.reps} reps`)
  }
  return parts.join(' · ')
}

/** EXERCISES on Me (spec 07 §4.3): done exercises newest first, filter, SHOW ALL for never-done and archived. */
export function ExerciseList({ userId }: { userId: string }) {
  const { openSheet } = useShell()
  const today = useToday()
  const catalog = useCatalog(userId)
  const records = useRecords(userId)
  const [filter, setFilter] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [archived, setArchived] = useState<CatalogExercise[]>([])

  useEffect(() => {
    if (!showAll) return
    let alive = true
    void fetchArchivedExercises().then((rows) => {
      if (alive && rows) setArchived(rows)
    })
    return () => {
      alive = false
    }
  }, [showAll])

  const byExercise = records.byExercise
  const { done, neverDone } = useMemo(() => {
    const doneRows = catalog.rows
      .filter((e) => (byExercise?.[e.id]?.sessionCount ?? 0) > 0)
      .sort((a, b) => (byExercise![b.id].lastDate ?? '').localeCompare(byExercise![a.id].lastDate ?? '') || a.name.localeCompare(b.name))
    const never = catalog.rows.filter((e) => (byExercise?.[e.id]?.sessionCount ?? 0) === 0).sort((a, b) => a.name.localeCompare(b.name))
    return { done: doneRows, neverDone: never }
  }, [catalog.rows, byExercise])

  const listed = [...done, ...(showAll ? neverDone : []), ...(showAll ? archived : [])]
  const groups = catalog.groups.filter((g) => listed.some((e) => e.muscleGroup === g.key))
  const visible = (rows: CatalogExercise[]) => (filter ? rows.filter((e) => e.muscleGroup === filter) : rows)

  const row = (e: CatalogExercise) => {
    const bests = byExercise?.[e.id]
    return (
      <li key={e.id}>
        <button type="button" onClick={() => openSheet('exercise', e.id)} className="pressable flex min-h-14 w-full items-center justify-between gap-3 rounded-m px-1 text-left">
          <span className="flex min-w-0 flex-col">
            <span className="type-title-s flex items-center gap-2 text-text-hi">
              <span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span>
              {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
            </span>
            <span className="type-body-s text-text-low">{metaOf(e, bests)}</span>
          </span>
          {bests?.lastDate ? <span className="type-body-s shrink-0 text-text-low">{relativeDate(bests.lastDate, today)}</span> : null}
        </button>
      </li>
    )
  }

  const loadingNow = catalog.status === 'loading' || (byExercise === null && catalog.status !== 'offline')
  if (loadingNow) {
    return (
      <section className="flex flex-col gap-3" aria-busy="true" aria-label="Exercises">
        <h2 className="type-display-s text-text-hi">EXERCISES</h2>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-14 rounded-m bg-surface-1" />
        ))}
      </section>
    )
  }
  if (catalog.status === 'offline') {
    return (
      <section className="flex flex-col items-start gap-3" aria-label="Exercises">
        <h2 className="type-display-s text-text-hi">EXERCISES</h2>
        <p className="type-body-m text-text-mid">Can't load exercises. Check your connection.</p>
        <Button variant="secondary" size="m" onClick={catalog.reload}>
          TRY AGAIN
        </Button>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Exercises">
      <h2 className="type-display-s text-text-hi">EXERCISES</h2>
      {listed.length > 0 ? (
        <div className="-mx-(--page-x) flex gap-2 overflow-x-auto px-(--page-x) py-1 medium:mx-0 medium:flex-wrap medium:overflow-visible medium:px-0" data-pager-ignore>
          <Button variant="secondary" size="s" aria-pressed={filter === null} className={filter === null ? 'bg-surface-3' : ''} onClick={() => setFilter(null)}>
            ALL
          </Button>
          {groups.map((g) => (
            <Button key={g.key} variant="secondary" size="s" aria-pressed={filter === g.key} className={filter === g.key ? 'bg-surface-3' : ''} onClick={() => setFilter(filter === g.key ? null : g.key)}>
              {g.label.toUpperCase()}
            </Button>
          ))}
        </div>
      ) : null}

      {done.length === 0 ? <p className="type-body-m text-text-mid">Your exercises show up here after your first workout.</p> : <ul>{visible(done).map(row)}</ul>}

      {showAll && neverDone.length > 0 ? <ul>{visible(neverDone).map(row)}</ul> : null}
      {showAll && archived.length > 0 ? (
        <>
          <h3 className="type-label text-text-mid">ARCHIVED</h3>
          <ul>{visible(archived).map(row)}</ul>
        </>
      ) : null}

      <div>
        <Button variant="secondary" size="m" aria-pressed={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'SHOW LESS' : 'SHOW ALL EXERCISES'}
        </Button>
      </div>
    </section>
  )
}
