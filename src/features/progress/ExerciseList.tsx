import { useMemo } from 'react'
import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { useCatalog } from '../exercises/useCatalog'
import { relativeDate } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { exerciseMeta } from './exerciseMeta'
import { useRecords } from './useRecords'

/** Rows shown on Me; the rest is behind ALL EXERCISES (spec 13 §6.2.1). */
const LATEST = 5

/** EXERCISES on Me: the five latest trained exercises and a button to the full browser (spec 13 Q6). */
export function ExerciseList({ userId }: { userId: string }) {
  const { openSheet } = useShell()
  const today = useToday()
  const catalog = useCatalog(userId)
  const records = useRecords(userId)

  const byExercise = records.byExercise
  // Newest session first (spec 07 §4.3), then A-Z
  const done = useMemo(
    () =>
      catalog.rows
        .filter((e) => (byExercise?.[e.id]?.sessionCount ?? 0) > 0)
        .sort((a, b) => (byExercise![b.id].lastDate ?? '').localeCompare(byExercise![a.id].lastDate ?? '') || a.name.localeCompare(b.name)),
    [catalog.rows, byExercise],
  )

  const loadingNow = catalog.status === 'loading' || (byExercise === null && catalog.status !== 'offline')
  if (loadingNow) {
    return (
      <section className="flex flex-col gap-3" aria-busy="true" aria-label="Exercises">
        <h2 className="type-display-s text-text-hi">EXERCISES</h2>
        {[0, 1, 2, 3, 4].map((i) => (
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

      {done.length === 0 ? (
        <p className="type-body-m text-text-mid">Your exercises show up here after your first workout.</p>
      ) : (
        <ul className="medium:max-w-(--measure)">
          {done.slice(0, LATEST).map((e) => {
            const bests = byExercise?.[e.id]
            return (
              <li key={e.id}>
                <button type="button" onClick={() => openSheet('exercise', e.id)} className="pressable row-hover flex min-h-14 w-full items-center justify-between gap-3 rounded-m px-1 text-left">
                  <span className="flex min-w-0 flex-col">
                    <span className="type-title-s flex items-center gap-2 text-text-hi">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span>
                      {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
                    </span>
                    <span className="type-body-s text-text-low">{exerciseMeta(e, bests)}</span>
                  </span>
                  {bests?.lastDate ? <span className="type-body-s shrink-0 text-text-low">{relativeDate(bests.lastDate, today)}</span> : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <Button variant="secondary" size="m" className="w-full medium:w-auto medium:max-w-(--action-max)" onClick={() => openSheet('exercises')}>
        ALL EXERCISES
        {done.length > 0 ? <span className="type-body-s text-text-mid">{done.length} trained</span> : null}
      </Button>
    </section>
  )
}
