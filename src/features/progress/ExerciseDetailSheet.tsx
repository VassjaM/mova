import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { SheetBack } from '../../components/SheetBack'
import { useSheetOrigin } from '../../components/sheetOrigin'
import { nestOrigin } from '../../components/sheetOrigin'
import { announce } from '../../lib/announce'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { MANAGE_ERROR_TEXT } from '../exercises/exerciseFormLogic'
import { fetchCatalog, readCatalogCache } from '../exercises/catalog'
import { fetchExercise, setExerciseArchived } from '../exercises/manageExercise'
import { StarButton } from '../exercises/browse/StarButton'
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

/** Exercise detail (spec 07 §4.4): records, chart, history, EDIT and RESTORE for own exercises (spec 18 §6.3). */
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
  const { openSheet } = useShell()
  const reduced = useReducedMotion()
  const metaRef = useRef<HTMLDivElement>(null)
  const restoredRef = useRef(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreError, setRestoreError] = useState<string>()
  const archivedNow = loaded && loaded !== 'error' ? loaded.archived : false

  // A8: the FAVOURITE chip enters after RESTORE (opacity + scale from starFrom); never on first mount
  useGSAP(
    () => {
      if (!restoredRef.current || archivedNow) return
      restoredRef.current = false
      // The chip is the only toggle button in the meta row; no wrapper element, so the layout stays as before
      const chip = metaRef.current?.querySelector('[aria-pressed]')
      if (reduced || !chip) return
      gsap.fromTo(
        chip,
        { opacity: 0, scale: sequence.browse.starFrom, transformOrigin: '50% 50%' },
        { opacity: 1, scale: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity,transform' },
      )
    },
    { dependencies: [archivedNow, reduced], revertOnUpdate: false },
  )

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
  const restore = async () => {
    if (!navigator.onLine) return setRestoreError("You're offline. Restore needs a connection.")
    setRestoreError(undefined)
    setRestoring(true)
    const ok = await setExerciseArchived(userId, exercise, false)
    setRestoring(false)
    if (!ok) return setRestoreError(MANAGE_ERROR_TEXT.failed)
    restoredRef.current = true
    announce(`Restored ${exercise.name}`)
    setLoaded({ exercise, archived: false })
  }
  // The edit sheet's back button returns here; this sheet's own origin rides along so its back button survives the round trip
  const edit = () => openSheet('exercise-edit', id, { from: { sheet: 'exercise', param: id, search: nestOrigin(origin) } })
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
        <div ref={metaRef} className="flex flex-wrap items-center gap-2">
          {own ? <span className="type-label-s text-text-mid">YOURS</span> : null}
          {archived ? <span className="type-label-s text-text-mid">ARCHIVED</span> : null}
          {/* Archived exercises are in no list, so a favourite would never show (spec 13 §6.5.3) */}
          {archived ? null : <StarButton variant="chip" on={favourites.has(id)} name={exercise.name} onToggle={(next) => toggleFavourite(userId, id, next)} />}
          {own ? (
            <Button variant="secondary" size="s" aria-label={`Edit ${exercise.name}`} onClick={edit}>
              EDIT
            </Button>
          ) : null}
        </div>
      </div>

      {own && archived ? (
        <div className="flex flex-col items-start gap-2">
          <p className="type-body-s text-text-mid">Archived: hidden from the picker and your routines. History stays.</p>
          <Button variant="secondary" size="s" loading={restoring} onClick={() => void restore()}>
            RESTORE
          </Button>
          {restoreError ? (
            <p role="alert" className="type-body-s text-text-mid">
              {restoreError}
            </p>
          ) : null}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p className="type-body-m text-text-mid">No sessions yet. Log it in a workout to see your progress here.</p>
      ) : (
        <>
          <RecordsTiles rows={rows} kind={exercise.kind} cardioMetric={exercise.cardioMetric} />
          <ExerciseChart rows={rows} kind={exercise.kind} today={today} cardioMetric={exercise.cardioMetric} />
          <ExerciseHistory exerciseId={id} kind={exercise.kind} rows={rows} cardioMetric={exercise.cardioMetric} indoorOption={exercise.indoorOption} />
        </>
      )}

    </div>
  )
}
