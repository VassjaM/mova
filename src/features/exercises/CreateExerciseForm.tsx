import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { createExercise } from './catalog'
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
}

/** Custom exercise form of the picker (spec 06 §4.3): name, type, extra weight, muscle group. Needs a connection. */
export function CreateExerciseForm({ userId, initialName, groups, existingNames, onCreated, onCancel }: Props) {
  const [name, setName] = useState(initialName)
  const [kind, setKind] = useState<ExerciseKind>('weighted')
  const [allowsAdded, setAllowsAdded] = useState(false)
  const [group, setGroup] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return
    if (existingNames.includes(trimmed.toLowerCase())) return setError('This exercise already exists.')
    if (!navigator.onLine) return setError("Can't create exercises offline. Pick an existing one.")
    setError(undefined)
    setSaving(true)
    const result = await createExercise(userId, {
      name: trimmed,
      kind,
      muscleGroup: group,
      allowsAddedWeight: kind === 'bodyweight' && allowsAdded,
    })
    setSaving(false)
    if ('error' in result) {
      setError(result.error === 'duplicate' ? 'You already have an exercise with this name.' : "Couldn't create the exercise. Check your connection.")
      return
    }
    onCreated(result.exercise)
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <TextField label="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} error={error} autoComplete="off" />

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

      {kind === 'bodyweight' ? <Switch label="Extra weight possible (+ kg)" checked={allowsAdded} onChange={setAllowsAdded} /> : null}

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
          CREATE
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          CANCEL
        </Button>
      </div>
    </form>
  )
}
