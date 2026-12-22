import { useEffect, useState } from 'react'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { SheetBack, useSheetOrigin } from '../../components/SheetBack'
import { fetchExercise, fetchCatalog, readCatalogCache, setExerciseArchived } from '../exercises/catalog'
import { StarButton } from '../exercises/browse/StarButton'
import { CreateExerciseForm } from '../exercises/CreateExerciseForm'
import { toggleFavourite, useFavourites } from '../exercises/favourites'
import type { CatalogExercise, MuscleGroup } from '../exercises/types'
import { useSignedIn } from '../auth/useAuth'
import { useToday } from '../workouts/useToday'
import { ExerciseChart } from './ExerciseChart'
import { ExerciseHistory } from './ExerciseHistory'
import { RecordsTiles } from './RecordsTiles'
import { useExerciseProgress } from './useExerciseProgress'

const KIND_LABEL = { weighted: 'Weights', bodyweight: 'Bodyweight', timed: 'Time', cardio: 'Cardio' } as const

const CARDIO_LABEL = { km_pace: 'km · pace', km_speed: 'km · speed', m_pace100: 'm · pace per 100 m', m_pace500: 'm · pace per 500 m', time: 'time' } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Loaded = { exercise: CatalogExercise; archived: boolean }

/** Exercise detail (spec 07 §4.4): records, chart, history, and own-exercise management. */
export function ExerciseDetailSheet({ params }: { tab: TabId; params: Record<string, string | undefined> }) {
  const id = params.id ?? ''
  const { userId } = useSignedIn()
  const origin = useSheetOrigin()
  const today = useToday()
  const cached = readCatalogCache(userId)
  const cachedExercise = cached?.rows.find((r) => r.id === id)
  const [loaded, setLoaded] = useState<Loaded | null | 'error'>(cachedExercise ? { exercise: cachedExercise, archived: false } : null)
  const [missing, setMissing] = useState(!UUID.test(id))
  const [groups, setGroups] = useState<MuscleGroup[]>(cached?.groups ?? [])
  const progress = useExerciseProgress(userId, id)
  const favourites = useFavourites(userId)

  useEffect(() => {
    if (!UUID.test(id)) return
    let alive = true
    void fetchExercise(id).then((result) => {
      if (!alive) return
      if (result === 'error') setLoaded((current) => current ?? 'error')
      else if (result === null) setMissing(true)
      else setLoaded(result)
    })
    void fetchCatalog(userId).then((catalog) => {
      if (alive && catalog) setGroups(catalog.groups)
    })
    return () => {
      alive = false
    }
  }, [id, userId])

  if (missing) return <p className="type-body-m text-text-mid">This exercise doesn't exist anymore.</p>
  if (loaded === 'error' || (progress.status === 'error' && !progress.rows)) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="type-body-m text-text-mid">Couldn't load this exercise.</p>
        <Button variant="secondary" size="m" onClick={progress.retry}>
          TRY AGAIN
        </Button>
      </div>
    )
  }
  if (!loaded || !progress.rows) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-m bg-surface-2" />
        ))}
      </div>
    )
  }

  const { exercise, archived } = loaded
  const rows = progress.rows
  const own = exercise.userId !== null
  const group = groups.find((g) => g.key === exercise.muscleGroup)?.label ?? 'Other'
  const kindLabel =
    exercise.kind === 'cardio'
      ? `Cardio · ${CARDIO_LABEL[exercise.cardioMetric ?? 'time']}`
      : exercise.kind === 'bodyweight' && exercise.allowsAddedWeight
        ? 'Bodyweight + kg'
        : KIND_LABEL[exercise.kind]

  return (
    <div className="flex flex-col gap-6 pb-2">
      <SheetBack origin={origin} />

      <div className="flex flex-col gap-1">
        <p className="type-body-m text-text-mid">
          {exercise.kind === 'cardio' ? kindLabel : `${group} · ${kindLabel}`}
        </p>
        <div className="flex items-center gap-2">
          {own ? <span className="type-label-s text-text-mid">YOURS</span> : null}
          {archived ? <span className="type-label-s text-text-mid">ARCHIVED</span> : null}
          {/* Archived exercises are in no list, so a favourite would never show (spec 13 §6.5.3) */}
          {archived ? null : <StarButton variant="chip" on={favourites.has(id)} name={exercise.name} onToggle={(next) => toggleFavourite(userId, id, next)} />}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="type-body-m text-text-mid">No sessions yet. Log it in a workout to see your progress here.</p>
      ) : (
        <>
          <RecordsTiles rows={rows} kind={exercise.kind} cardioMetric={exercise.cardioMetric} />
          <ExerciseChart rows={rows} kind={exercise.kind} today={today} cardioMetric={exercise.cardioMetric} />
          <ExerciseHistory exerciseId={id} kind={exercise.kind} rows={rows} cardioMetric={exercise.cardioMetric} indoorOption={exercise.indoorOption} />
        </>
      )}

      {own ? <ManageExercise userId={userId} exercise={exercise} archived={archived} groups={groups} onChanged={setLoaded} /> : null}
    </div>
  )
}

/** Rename, change the muscle group, archive / unarchive (spec 07 §4.4.4). Needs a connection. */
function ManageExercise({
  userId,
  exercise,
  archived,
  groups,
  onChanged,
}: {
  userId: string
  exercise: CatalogExercise
  archived: boolean
  groups: MuscleGroup[]
  onChanged: (loaded: Loaded) => void
}) {
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const archive = async (next: boolean) => {
    if (!navigator.onLine) return setError("Can't change exercises offline.")
    setError(undefined)
    setBusy(true)
    const ok = await setExerciseArchived(userId, exercise, next)
    setBusy(false)
    if (!ok) return setError("Couldn't save. Check your connection.")
    onChanged({ exercise, archived: next })
  }

  return (
    <section className="flex flex-col gap-3 border-t border-line pt-4" aria-label="Manage exercise">
      {editing ? (
        <CreateExerciseForm
          userId={userId}
          initialName={exercise.name}
          editing={exercise}
          groups={groups}
          existingNames={(readCatalogCache(userId)?.rows ?? []).filter((r) => r.id !== exercise.id).map((r) => r.name.toLowerCase())}
          onCancel={() => setEditing(false)}
          onCreated={(updated) => {
            setEditing(false)
            onChanged({ exercise: updated, archived })
          }}
        />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <Button variant="secondary" size="s" onClick={() => setEditing(true)}>
            EDIT
          </Button>
          {archived ? (
            <Button variant="secondary" size="s" loading={busy} onClick={() => void archive(false)}>
              UNARCHIVE
            </Button>
          ) : (
            <ArmedButton label="ARCHIVE" armedLabel="TAP AGAIN TO ARCHIVE" variant="ghost" size="s" loading={busy} onConfirm={() => void archive(true)} />
          )}
          <p className="type-body-s text-text-low">Archived exercises leave the picker. Routines start without them. Your history stays.</p>
        </div>
      )}
      {error ? (
        <p className="type-body-s text-text-mid" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
