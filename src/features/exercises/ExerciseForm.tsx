import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { createExercise } from './catalog'
import { DISTANCE_OPTIONS, KIND_OPTIONS, NO_GROUP, muscleOptions } from './exerciseFormLogic'
import { RadioTiles } from './RadioTiles'
import type { CardioMetric, CatalogExercise, ExerciseKind, MuscleGroup } from './types'

interface Props {
  userId: string
  initialName: string
  groups: MuscleGroup[]
  existingNames: string[]
  onCreated: (exercise: CatalogExercise) => void
  onCancel: () => void
  /** Pre-selected muscle group when the form opens from a group view (spec 13 §6.1.5). */
  initialGroup?: string | null
  initialKind?: ExerciseKind
  /** 'inline' = picker: secondary CREATE beside CANCEL, because the picker footer holds the primary START.
   *  'sheet' = own sheet: full-width primary CREATE with CANCEL below (spec 18 §6.4). */
  layout?: 'inline' | 'sheet'
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

/** Exercise form (spec 18 §6.4.1): name, TYPE, DISTANCE (cardio) and MUSCLE GROUP as radio tiles. Needs a connection. */
export function ExerciseForm({ userId, initialName, groups, existingNames, onCreated, onCancel, initialGroup = null, initialKind = 'weighted', layout = 'inline' }: Props) {
  const [name, setName] = useState(initialName)
  const [kind, setKind] = useState<ExerciseKind>(initialKind)
  const [allowsAdded, setAllowsAdded] = useState(false)
  const [metric, setMetric] = useState<CardioMetric>('km_pace')
  const [group, setGroup] = useState<string>(initialGroup ?? NO_GROUP)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const online = useOnline()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving || !online) return
    if (existingNames.includes(trimmed.toLowerCase())) return setError('This exercise already exists.')
    setError(undefined)
    setSaving(true)
    const result = await createExercise(userId, {
      name: trimmed,
      kind,
      // Cardio is always in its own group; NONE is stored as no group ("Other")
      muscleGroup: kind === 'cardio' || group === NO_GROUP ? null : group,
      allowsAddedWeight: kind === 'bodyweight' && allowsAdded,
      cardioMetric: kind === 'cardio' ? metric : null,
    })
    setSaving(false)
    if ('error' in result) {
      setError(result.error === 'duplicate' ? 'You already have an exercise with this name.' : "Couldn't create the exercise. Check your connection.")
      return
    }
    onCreated(result.exercise)
  }

  const sheet = layout === 'sheet'

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <TextField label="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} error={error} autoComplete="off" />

      <RadioTiles label="TYPE" layout="two" options={KIND_OPTIONS} value={kind} onChange={setKind} />

      {kind === 'bodyweight' ? <Switch label="Extra weight possible (+ kg)" checked={allowsAdded} onChange={setAllowsAdded} /> : null}

      {kind === 'cardio' ? <RadioTiles label="DISTANCE" layout="two" options={DISTANCE_OPTIONS} value={metric} onChange={setMetric} /> : null}

      {/* Cardio is always in the group 'cardio', so it has no group tiles */}
      {kind !== 'cardio' ? <RadioTiles label="MUSCLE GROUP" layout="three" options={muscleOptions(groups)} value={group} onChange={setGroup} /> : null}

      {!online ? (
        <p role="status" className="type-body-s rounded-m bg-surface-2 px-3.5 py-2.5 text-text-mid">
          You're offline. Creating needs a connection.
        </p>
      ) : null}

      <div className={sheet ? 'flex flex-col gap-2' : 'flex gap-2'}>
        <Button type="submit" variant={sheet ? 'primary' : 'secondary'} size={sheet ? 'l' : 'm'} loading={saving} disabled={!name.trim() || !online} className={sheet ? 'w-full' : ''}>
          CREATE
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          CANCEL
        </Button>
      </div>
    </form>
  )
}
