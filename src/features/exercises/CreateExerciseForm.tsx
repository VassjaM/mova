import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { createExercise, updateExercise } from './catalog'
import type { CardioMetric, CatalogExercise, ExerciseKind, MuscleGroup } from './types'

const KINDS: { kind: ExerciseKind; label: string }[] = [
  { kind: 'weighted', label: 'WEIGHTS' },
  { kind: 'bodyweight', label: 'BODYWEIGHT' },
  { kind: 'timed', label: 'TIME' },
  { kind: 'cardio', label: 'CARDIO' },
]

/** What a own cardio activity logs besides time (spec 12 §3); NONE is time only. */
const DISTANCES: { metric: CardioMetric; label: string }[] = [
  { metric: 'km_pace', label: 'KM · PACE' },
  { metric: 'km_speed', label: 'KM · SPEED' },
  { metric: 'm_pace100', label: 'METRES' },
  { metric: 'time', label: 'NONE' },
]

/** Read-only description of an own cardio activity in edit mode (spec 12 §6.4). */
const CARDIO_METRIC_TEXT = { km_pace: 'km · pace', km_speed: 'km · speed', m_pace100: 'm · pace per 100 m', m_pace500: 'm · pace per 500 m', time: 'time' } as const

interface Props {
  userId: string
  initialName: string
  groups: MuscleGroup[]
  existingNames: string[]
  onCreated: (exercise: CatalogExercise) => void
  onCancel: () => void
  /** Edit mode (spec 07 §4.4.4): name and muscle group only; the type is fixed after creation. */
  editing?: CatalogExercise
  /** Pre-selected chips when the form opens from a group view (spec 13 §6.1.5). */
  initialGroup?: string | null
  initialKind?: ExerciseKind
}

/** Custom exercise form of the picker (spec 06 §4.3): name, type, extra weight, muscle group. Needs a connection. */
export function CreateExerciseForm({ userId, initialName, groups, existingNames, onCreated, onCancel, editing, initialGroup = null, initialKind = 'weighted' }: Props) {
  const [name, setName] = useState(editing?.name ?? initialName)
  const [kind, setKind] = useState<ExerciseKind>(editing?.kind ?? initialKind)
  const [allowsAdded, setAllowsAdded] = useState(editing?.allowsAddedWeight ?? false)
  const [metric, setMetric] = useState<CardioMetric>('km_pace')
  const [group, setGroup] = useState<string | null>(editing ? editing.muscleGroup : initialGroup)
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
      muscleGroup: kind === 'cardio' ? null : group,
      allowsAddedWeight: kind === 'bodyweight' && allowsAdded,
      cardioMetric: kind === 'cardio' ? metric : null,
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
        <p className="type-body-s text-text-low">
          {editing.kind === 'cardio' ? `Cardio · ${CARDIO_METRIC_TEXT[editing.cardioMetric ?? 'time']}. ` : ''}
          Type can't change after creation: saved sets depend on it.
        </p>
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

      {!editing && kind === 'cardio' ? (
        <div className="flex flex-col gap-2">
          <span className="type-label text-text-mid">DISTANCE</span>
          <div className="flex flex-wrap gap-2">
            {DISTANCES.map((item) => (
              <Button
                key={item.metric}
                variant="secondary"
                size="s"
                aria-pressed={metric === item.metric}
                className={metric === item.metric ? 'bg-surface-3' : ''}
                onClick={() => setMetric(item.metric)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {/* cardio is always in the group 'cardio', so it has no chips; other kinds never offer that group */}
      {(editing?.kind ?? kind) !== 'cardio' ? (
      <div className="flex flex-col gap-2">
        <span className="type-label text-text-mid">MUSCLE GROUP (OPTIONAL)</span>
        <div className="flex flex-wrap gap-2">
          {groups.filter((g) => g.key !== 'cardio').map((g) => (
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
      ) : null}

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
