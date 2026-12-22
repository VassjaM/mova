import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router'
import type { TabId } from '../../app/tabs'
import { readLastSetsCache, readRestSec } from '../exercises/catalog'
import { refreshFavouritesOnce } from '../exercises/favourites'
import { ExercisePicker, type PickResult } from '../exercises/ExercisePicker'
import { useSignedIn } from '../auth/useAuth'
import { refreshBodyWeightOnce } from '../profile/bodyWeight'
import { refreshRecordsOnce } from '../progress/useRecords'
import { DEFAULT_REST_SEC, createDraft, exerciseFromCatalog, saveDraft, useDraft } from './draft'

/** Start sheet (spec 06 §4.3): pick exercises in order, then the workout replaces the sheet. */
export function StartSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const draft = useDraft(userId)
  const navigate = useNavigate()

  // The picker and the summary both want a fresh body weight (spec 06 §9.2)
  useEffect(() => {
    refreshBodyWeightOnce(userId)
    // All-time bests for the live PR chip (spec 07 §4.5)
    refreshRecordsOnce(userId)
    refreshFavouritesOnce(userId)
  }, [userId])

  // A workout is already open on this device: continue it instead of starting another
  if (draft) return <Navigate to="/workout" replace state={{ inApp: true }} />

  const start = (result: PickResult) => {
    const last = readLastSetsCache(userId)?.byExercise ?? {}
    const exercises = result.exercises.map((e) =>
      exerciseFromCatalog(e, last[e.id], readRestSec(userId, e.id, DEFAULT_REST_SEC), result.planned?.[e.id]),
    )
    const source = result.routine ? ({ kind: 'routine', routineId: result.routine.id } as const) : result.repeatOf ? ({ kind: 'repeat', workoutId: result.repeatOf } as const) : ({ kind: 'new' } as const)
    const draft = createDraft(userId, exercises, source)
    // The routine's name becomes the workout title; it can be changed on the summary (spec 07 Q12)
    saveDraft(result.routine ? { ...draft, title: result.routine.name } : draft)
    // The sheet entry becomes the workout: back from the workout goes to Today, never into the picker
    navigate('/workout', { replace: true, state: { inApp: true } })
  }

  return <ExercisePicker userId={userId} mode="start" memoryKey="start" onSubmit={start} />
}
