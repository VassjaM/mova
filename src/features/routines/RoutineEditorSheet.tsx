import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { MorphLabel } from '../../components/MorphLabel'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { sequence } from '../../lib/motion'
import { useSignedIn } from '../auth/useAuth'
import { useCatalog } from '../exercises/useCatalog'
import { ExercisePicker } from '../exercises/ExercisePicker'
import { MAX_EXERCISES } from '../workouts/draft'
import { moveItem, type Routine } from './next'
import { deleteRoutine, saveRoutines, useRoutines } from './useRoutines'

const NAME_MAX = 40
const SETS_MIN = 1
const SETS_MAX = 20
const DEFAULT_SETS = 3

interface Edit {
  name: string
  inSplit: boolean
  exercises: { exerciseId: string; targetSets: number }[]
}

/** Unsaved edits per routine id until the app reloads (spec 07 §4.8). */
const unsaved = new Map<string, Edit>()

/** Forgets the unsaved edits of a routine that was deleted elsewhere (the routines sheet). */
// Exported for RoutinesSheet (deletes forget unsaved edits); moving it out would change how the editor chunk loads. Fast Refresh only.
// oxlint-disable-next-line react/only-export-components
export const clearUnsavedEdit = (id: string): void => void unsaved.delete(id)

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
)
const ICON = { up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', close: 'M6 6l12 12M18 6L6 18' }

const same = (a: Edit, b: Edit): boolean => a.name === b.name && a.inSplit === b.inSplit && JSON.stringify(a.exercises) === JSON.stringify(b.exercises)
const baseOf = (routine: Routine | undefined): Edit => (routine ? { name: routine.name, inSplit: routine.rotation !== null, exercises: routine.exercises } : { name: '', inSplit: true, exercises: [] })

/** Routine editor (spec 07 §4.8): name, split membership, exercises with planned sets. */
export function RoutineEditorSheet({ params }: { tab: TabId; params: Record<string, string | undefined> }) {
  const id = params.id ?? 'new'
  const isNew = id === 'new'
  const { userId } = useSignedIn()
  const { openSheet } = useShell()
  const { routines, known } = useRoutines(userId)
  const routine = routines.find((r) => r.id === id)
  const base = baseOf(routine)
  const catalog = useCatalog(userId)

  const restored = unsaved.get(id)
  const [edit, setEdit] = useState<Edit>(() => restored ?? base)
  const [wasRestored] = useState(() => restored !== undefined)
  const [picking, setPicking] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string>()
  const timer = useRef<number>(undefined)
  const loadedFor = useRef(routine ? id : null)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // An existing routine arrives with the first load; take it once unless the user already edited
  useEffect(() => {
    if (routine && loadedFor.current !== id && !unsaved.has(id)) {
      loadedFor.current = id
      setEdit(baseOf(routine))
    }
  }, [routine, id])

  const change = (next: Edit) => {
    setEdit(next)
    unsaved.set(id, next)
  }

  if (!isNew && !routine && known) return <p className="type-body-m text-text-mid">This routine doesn't exist anymore.</p>

  const nameOf = (exerciseId: string) => catalog.rows.find((e) => e.id === exerciseId)
  const dirty = isNew || !same(edit, base)
  const canSave = edit.name.trim() !== '' && edit.exercises.length > 0 && dirty && state === 'idle'

  if (picking) {
    return (
      <div className="flex flex-col gap-4">
        <Button variant="ghost" size="s" onClick={() => setPicking(false)}>
          ‹ BACK TO ROUTINE
        </Button>
        <ExercisePicker
          userId={userId}
          mode="add"
          existingIds={edit.exercises.map((e) => e.exerciseId)}
          existingLabel="IN ROUTINE"
          onSubmit={(result) => {
            change({ ...edit, exercises: [...edit.exercises, ...result.exercises.map((e) => ({ exerciseId: e.id, targetSets: DEFAULT_SETS }))].slice(0, MAX_EXERCISES) })
            setPicking(false)
          }}
        />
      </div>
    )
  }

  const save = async () => {
    setError(undefined)
    setState('saving')
    const { result } = await saveRoutines(userId, [
      { ...(isNew ? {} : { id }), name: edit.name.trim(), in_split: edit.inSplit, exercises: edit.exercises.map((e) => ({ exercise_id: e.exerciseId, target_sets: e.targetSets })) },
    ])
    if (result !== 'ok') {
      setState('idle')
      setError(
        result === 'duplicate'
          ? 'You already have a routine with this name.'
          : result === 'offline'
            ? "Can't change routines offline."
            : result === 'limit'
              ? '20 routines max.'
              : "Couldn't save. Check your connection.",
      )
      return
    }
    unsaved.delete(id)
    setState('saved')
    timer.current = window.setTimeout(() => openSheet('routines'), sequence.focus.savedHold * 1000)
  }

  const remove = async () => {
    setError(undefined)
    const result = await deleteRoutine(userId, id)
    if (result !== 'ok') return setError(result === 'offline' ? "Can't change routines offline." : "Couldn't delete. Check your connection.")
    unsaved.delete(id)
    openSheet('routines')
  }

  return (
    <div className="flex flex-col gap-5 pb-2">
      <div className="-mt-2">
        <Button variant="ghost" size="s" onClick={() => openSheet('routines')}>
          ‹ ROUTINES
        </Button>
      </div>

      {wasRestored && dirty && !isNew ? (
        <div className="flex items-center justify-between gap-3">
          <p className="type-body-s text-text-low">Unsaved changes restored.</p>
          <Button
            variant="ghost"
            size="s"
            onClick={() => {
              unsaved.delete(id)
              setEdit(base)
            }}
          >
            DISCARD CHANGES
          </Button>
        </div>
      ) : null}

      <TextField label="Name" placeholder="e.g. Push" maxLength={NAME_MAX} required value={edit.name} onChange={(e) => change({ ...edit, name: e.target.value })} error={error?.includes('name') ? error : undefined} />

      <Switch label="Part of my split" hint="MOVA suggests split routines in turn." checked={edit.inSplit} onChange={(inSplit) => change({ ...edit, inSplit })} />

      <section className="flex flex-col gap-1" aria-label="Exercises">
        <h2 className="type-label text-text-mid">EXERCISES</h2>
        {edit.exercises.length === 0 ? <p className="type-body-m text-text-mid">No exercises yet.</p> : null}
        <ul>
          {edit.exercises.map((e, i) => {
            const exercise = nameOf(e.exerciseId)
            const name = exercise?.name ?? 'Exercise'
            const setTo = (sets: number) => change({ ...edit, exercises: edit.exercises.map((x, j) => (j === i ? { ...x, targetSets: Math.min(SETS_MAX, Math.max(SETS_MIN, sets)) } : x)) })
            return (
              <li key={e.exerciseId} className="flex flex-col gap-1 border-b border-line py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-title-s min-w-0 truncate text-text-hi">{name}</span>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} icon={<Icon path={ICON.close} />} onClick={() => change({ ...edit, exercises: edit.exercises.filter((_, j) => j !== i) })} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1" role="group" aria-label={`Planned sets of ${name}`}>
                    <Button variant="secondary" size="icon" aria-label={`Fewer sets of ${name}`} disabled={e.targetSets <= SETS_MIN} onClick={() => setTo(e.targetSets - 1)}>
                      −
                    </Button>
                    <span className="type-title-s tabular w-16 text-center text-text-hi" aria-live="polite">
                      {e.targetSets} {e.targetSets === 1 ? 'set' : 'sets'}
                    </span>
                    <Button variant="secondary" size="icon" aria-label={`More sets of ${name}`} disabled={e.targetSets >= SETS_MAX} onClick={() => setTo(e.targetSets + 1)}>
                      +
                    </Button>
                  </div>
                  <div className="flex">
                    <Button variant="ghost" size="icon" aria-label={`Move ${name} up`} icon={<Icon path={ICON.up} />} disabled={i === 0} onClick={() => change({ ...edit, exercises: moveItem(edit.exercises, i, i - 1) })} />
                    <Button variant="ghost" size="icon" aria-label={`Move ${name} down`} icon={<Icon path={ICON.down} />} disabled={i === edit.exercises.length - 1} onClick={() => change({ ...edit, exercises: moveItem(edit.exercises, i, i + 1) })} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="pt-2">
          <Button variant="secondary" size="m" disabled={edit.exercises.length >= MAX_EXERCISES} onClick={() => setPicking(true)}>
            + ADD EXERCISES
          </Button>
        </div>
      </section>

      {error && !error.includes('name') ? (
        <p className="type-body-s text-text-mid" role="alert">
          {error}
        </p>
      ) : null}

      {!isNew ? (
        <div className="flex flex-col items-start gap-1">
          <ArmedButton label="DELETE ROUTINE" armedLabel="TAP AGAIN TO DELETE" size="s" onConfirm={() => void remove()} />
          <p className="type-body-s text-text-low">Workouts you did with it keep their data and title.</p>
        </div>
      ) : null}

      <div className="sticky bottom-0 -mx-(--page-x) border-t border-line bg-surface-1 px-(--page-x) pb-1 pt-3">
        <Button variant="primary" size="l" className="w-full" disabled={!canSave && state !== 'saved'} loading={state === 'saving'} onClick={() => void save()}>
          <MorphLabel active={state === 'saved'} idle="SAVE ROUTINE" done="SAVED" />
        </Button>
      </div>
    </div>
  )
}
