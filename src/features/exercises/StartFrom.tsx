import { useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { startOrder } from '../routines/next'
import { useRoutines } from '../routines/useRoutines'
import { fetchLastWorkout, readLastWorkout, type LastWorkoutCache } from './catalog'
import type { CatalogExercise, MuscleGroup } from './types'
import { autoTitle, groupKeysBySets } from '../workouts/title'
import { weekdayName } from '../workouts/week'

const RepeatIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 2l4 4-4 4" />
    <path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <path d="M7 22l-4-4 4-4" />
    <path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </svg>
)

interface Props {
  userId: string
  rows: CatalogExercise[]
  groups: MuscleGroup[]
  /** Fills the selection: exercise ids in order with their planned set counts. */
  onRepeat: (source: LastWorkoutCache, picks: { id: string; sets: number }[]) => void
  /** Fills the selection from a routine (same behavior as REPEAT LAST).  = archived or missing exercises. */
  onRoutine: (routine: { id: string; name: string }, picks: { id: string; sets: number }[], skipped: number) => void
}

/**
 * The "START FROM" row of the start sheet (spec 06 §4.3, §4.3.1). Phase 4 has one chip, REPEAT LAST.
 * Phase 5 adds routine chips here; they behave the same way (fill the selection, START stays the action).
 */
export function StartFrom({ userId, rows, groups, onRepeat, onRoutine }: Props) {
  const { routines, lastDone, next } = useRoutines(userId)
  const [last, setLast] = useState<LastWorkoutCache | null>(() => readLastWorkout(userId))

  useEffect(() => {
    let alive = true
    void fetchLastWorkout(userId).then((fresh) => {
      if (alive && fresh) setLast(fresh)
    })
    return () => {
      alive = false
    }
  }, [userId])

  // Archived or missing exercises are skipped
  const picks = last ? last.exercises.filter((e) => rows.some((r) => r.id === e.exerciseId)).map((e) => ({ id: e.exerciseId, sets: e.sets })) : []
  const chips = startOrder(routines, lastDone).flatMap((routine) => {
    const routinePicks = routine.exercises.filter((e) => rows.some((r) => r.id === e.exerciseId)).map((e) => ({ id: e.exerciseId, sets: e.targetSets }))
    // A routine whose exercises are all gone has no chip
    return routinePicks.length > 0 ? [{ routine, picks: routinePicks, skipped: routine.exercises.length - routinePicks.length }] : []
  })
  if (chips.length === 0 && (!last || picks.length === 0)) return null

  const title = !last
    ? ''
    : last.title ??
    autoTitle(
      groupKeysBySets(
        last.exercises.map((e) => ({ muscleGroup: rows.find((r) => r.id === e.exerciseId)?.muscleGroup ?? null, sets: Array.from({ length: e.sets }) })),
        groups,
      ),
      last.exercises.map((e) => rows.find((r) => r.id === e.exerciseId)?.name ?? ''),
      groups,
    )
  const day = last ? weekdayName(last.workoutDate) : ''

  return (
    <div className="flex flex-col gap-2">
      <span className="type-label text-text-low">START FROM</span>
      <div className="-mx-(--page-x) flex snap-x gap-2 overflow-x-auto px-(--page-x) py-1 medium:mx-0 medium:flex-wrap medium:overflow-visible medium:px-0" data-swipe-ignore>
        {chips.map(({ routine, picks: routinePicks, skipped }) => {
          const isNext = next?.id === routine.id
          const count = routine.exercises.length - skipped
          return (
            <Button
              key={routine.id}
              variant="secondary"
              size="s"
              className="shrink-0 snap-start"
              aria-label={`Start from ${routine.name}${isNext ? ", next in your split" : ""}, ${count} ${count === 1 ? "exercise" : "exercises"}`}
              onClick={() => onRoutine({ id: routine.id, name: routine.name }, routinePicks, skipped)}
            >
              {routine.name.toUpperCase()}
              {isNext ? <span className="type-label-s text-text-mid">NEXT</span> : null}
              <span className="type-body-s text-text-mid">{count}</span>
            </Button>
          )
        })}
        {last && picks.length > 0 ? (
        <Button
          variant="secondary"
          size="s"
          className="shrink-0 snap-start"
          icon={<RepeatIcon />}
          aria-label={`Repeat last workout: ${title}, ${day}`}
          onClick={() => onRepeat(last, picks)}
        >
          REPEAT LAST
          <span className="type-body-s text-text-mid">
            {title} · {day}
          </span>
        </Button>
        ) : null}
      </div>
    </div>
  )
}
