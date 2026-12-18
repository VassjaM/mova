import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { createExercise, updateExercise } from './catalog'
import type { CatalogExercise, ExerciseKind, MuscleGroup } from './types'

const KINDS: { kind: ExerciseKind; label: string }[] = [
  { kind: 'weighted', label: 'WEIGHTS' },
  { kind: 'bodyweight', label: 'BODYWEIGHT' },
  { kind: 'timed', label: 'TIME' },
]

interface Props {
  userId: string
  initialName: string
  groups: MuscleGroup[]
  existingNames: string[]
  onCreated: (exercise: CatalogExercise) => void
  onCancel: () => void
  /** Edit mode (spec 07 §4.4.4): name and muscle group only; the type is fixed after creation. */
  editing?: CatalogExercise
}

/** Custom exercise form of the picker (spec 06 §4.3): name, type, extra weight, muscle group. Needs a connection. */
export function CreateExerciseForm({ userId, initialName, groups, existingNames, onCreated, onCancel, editing }: Props) {
  const [name, setName] = useState(editing?.name ?? initialName)
  const [kind, setKind] = useState<ExerciseKind>(editing?.kind ?? 'weighted')
  const [allowsAdded, setAllowsAdded] = useState(editing?.allowsAddedWeight ?? false)
  const [group, setGroup] = useState<string | null>(editing?.muscleGroup ?? null)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return
    if (existingNames.includes(trimmed.toLowerCase())) return setError(editing ? 'You already have an exercise with this name.' : 'This exercise already exists.')
    if (!navigator.onLine) return setError(editing ? "Can't change exercises offline." : "Can't create exercises offline. Pick an existing one.")
    setError(undefined)
    setSaving(true)
    const result = await (editing
      ? updateExercise(userId, editing.id, { name: trimmed, muscleGroup: group })
      : createExercise(userId, {
      name: trimmed,
      kind,
      muscleGroup: group,
      allowsAddedWeight: kind === 'bodyweight' && allowsAdded,
    }))
    setSaving(false)
    if ('error' in result) {
      setError(result.error === 'duplicate' ? 'You already have an exercise with this name.' : editing ? "Couldn't save. Check your connection." : "Couldn't create the exercise. Check your connection.")
      return
    }
    onCreated(result.exercise)
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <TextField label="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} error={error} autoComplete="off" />

      {editing ? (
        <p className="type-body-s text-text-low">Type can't change after creation: saved sets depend on it.</p>
      ) : (
      <div className="flex flex-col gap-2">
        <span className="type-label text-text-mid">TYPE</span>
        <div className="flex gap-2">
          {KINDS.map((item) => (
            <Button
              key={item.kind}
              variant="secondary"
              size="s"
              aria-pressed={kind === item.kind}
              className={kind === item.kind ? 'bg-surface-3' : ''}
              onClick={() => setKind(item.kind)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>
      )}

      {!editing && kind === 'bodyweight' ? <Switch label="Extra weight possible (+ kg)" checked={allowsAdded} onChange={setAllowsAdded} /> : null}

      <div className="flex flex-col gap-2">
        <span className="type-label text-text-mid">MUSCLE GROUP (OPTIONAL)</span>
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <Button
              key={g.key}
              variant="secondary"
              size="s"
              aria-pressed={group === g.key}
              className={group === g.key ? 'bg-surface-3' : ''}
              onClick={() => setGroup(group === g.key ? null : g.key)}
            >
              {g.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" variant="secondary" size="m" loading={saving} disabled={!name.trim()}>
          {editing ? 'SAVE' : 'CREATE'}
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          CANCEL
        </Button>
      </div>
    </form>
  )
}
