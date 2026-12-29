import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { useOnline } from '../../lib/useOnline'
import { createExercise } from './catalog'
import { updateExercise } from './manageExercise'
import {
  DISTANCE_OPTIONS,
  KIND_OPTIONS,
  MANAGE_ERROR_TEXT,
  NO_GROUP,
  distanceName,
  kindName,
  lockedTypeNote,
  muscleOptions,
  nameClash,
  updateOf,
  valuesOf,
  type Usage,
} from './exerciseFormLogic'
import { RadioTiles } from './RadioTiles'
import type { CardioMetric, CatalogExercise, ExerciseKind, MuscleGroup } from './types'

/** Edit mode (spec 18 §6.4): the exercise, what is known about its use and the callbacks of the sheet. */
interface EditMode {
  exercise: CatalogExercise
  usage: Usage
  onSaved: (exercise: CatalogExercise) => void
  /** The server refused a type change because sets exist: the sheet reloads the usage and locks the type. */
  onTypeLocked: () => void
}

interface Props {
  userId: string
  initialName: string
  groups: MuscleGroup[]
  /** Lower-case names that are taken; in edit mode without the exercise itself. */
  existingNames: string[]
  /** Own archived exercises (without the one being edited): a name clash with one offers RESTORE IT (spec 18 M8). */
  archivedOwn?: readonly CatalogExercise[]
  onRestoreIt?: (archived: CatalogExercise) => Promise<void>
  /** The server reported a duplicate name: refresh what the clash check knows (archived list, catalog).
   *  The form waits for it, so the active text never flashes before the archived one (review 18 N10). */
  onDuplicate?: () => Promise<void>
  /** Create mode only. */
  onCreated?: (exercise: CatalogExercise) => void
  onCancel: () => void
  /** Pre-selected muscle group when the form opens from a group view (spec 13 §6.1.5). */
  initialGroup?: string | null
  initialKind?: ExerciseKind
  /** 'inline' = picker: secondary CREATE beside CANCEL, because the picker footer holds the primary START.
   *  'sheet' = own sheet: full-width primary CREATE / SAVE with CANCEL below (spec 18 §6.4). */
  layout?: 'inline' | 'sheet'
  edit?: EditMode
}

/** A TYPE / DISTANCE that cannot change any more: one read-only line instead of tiles. */
function LockedLine({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="type-label text-text-mid">{label}</h3>
      <p className="type-body-m text-text-hi">{value}</p>
      {note ? <p className="type-body-s text-text-low">{note}</p> : null}
    </div>
  )
}

/** Exercise form (spec 18 §6.4.1): name, TYPE, DISTANCE (cardio) and MUSCLE GROUP as radio tiles. Needs a connection. */
export function ExerciseForm({
  userId,
  initialName,
  groups,
  existingNames,
  archivedOwn = [],
  onRestoreIt,
  onDuplicate,
  onCreated,
  onCancel,
  initialGroup = null,
  initialKind = 'weighted',
  layout = 'inline',
  edit,
}: Props) {
  // Edit mode starts from the saved exercise; create mode from the query / picker
  const start = edit ? valuesOf(edit.exercise) : null
  const [name, setName] = useState(start?.name ?? initialName)
  const [kind, setKind] = useState<ExerciseKind>(start?.kind ?? initialKind)
  const [allowsAdded, setAllowsAdded] = useState(start?.allowsAdded ?? false)
  const [metric, setMetric] = useState<CardioMetric>(start?.metric ?? 'km_pace')
  const [group, setGroup] = useState<string>(start?.group ?? initialGroup ?? NO_GROUP)
  const [serverError, setServerError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const online = useOnline()

  // Type is fixed once the exercise has sets (or the usage is unknown); then the saved values win over whatever was tapped
  const locked = edit ? edit.usage.state !== 'never' : false
  const effectiveKind = locked && edit ? edit.exercise.kind : kind
  const effectiveMetric = locked && edit ? (edit.exercise.cardioMetric ?? 'time') : metric
  const clash = nameClash(name, existingNames, archivedOwn)
  const clashText = clash?.kind === 'active' ? MANAGE_ERROR_TEXT.duplicate : clash?.kind === 'archived' ? 'You have an archived exercise with this name.' : undefined
  const nameError = clashText ?? serverError

  const update = edit ? updateOf(edit.exercise, { name, kind: effectiveKind, allowsAdded, metric: effectiveMetric, group }) : null
  const canSubmit = !!name.trim() && online && !clash && (!edit || update !== null)

  // Keeps `saving` on while the clash data refreshes; the refreshed clash check then overrides this text if the name is archived
  const handleDuplicate = async () => {
    await onDuplicate?.()
    setSaving(false)
    setServerError(MANAGE_ERROR_TEXT.duplicate)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving || !online || clash) return
    setServerError(undefined)
    setFormError(undefined)

    if (edit) {
      if (!update) return
      setSaving(true)
      const result = await updateExercise(userId, edit.exercise.id, update)
      if ('error' in result && result.error === 'duplicate') return handleDuplicate()
      setSaving(false)
      if ('error' in result) {
        setFormError(MANAGE_ERROR_TEXT[result.error])
        if (result.error === 'type_locked') edit.onTypeLocked()
        return
      }
      edit.onSaved(result.exercise)
      return
    }

    setSaving(true)
    const result = await createExercise(userId, {
      name: trimmed,
      kind,
      // Cardio is always in its own group; NONE is stored as no group ("Other")
      muscleGroup: kind === 'cardio' || group === NO_GROUP ? null : group,
      allowsAddedWeight: kind === 'bodyweight' && allowsAdded,
      cardioMetric: kind === 'cardio' ? metric : null,
    })
    if ('error' in result && result.error === 'duplicate') return handleDuplicate()
    setSaving(false)
    if ('error' in result) {
      setFormError("Couldn't create the exercise. Check your connection.")
      return
    }
    onCreated?.(result.exercise)
  }

  const restoreIt = async () => {
    const hit = clash?.kind === 'archived' ? archivedOwn.find((a) => a.id === clash.id) : undefined
    if (!hit || !onRestoreIt) return
    setRestoring(true)
    await onRestoreIt(hit)
    setRestoring(false)
  }

  const sheet = layout === 'sheet'
  const addedLocked = locked && !!edit?.exercise.allowsAddedWeight

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <TextField
          label="Name"
          maxLength={40}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setServerError(undefined)
          }}
          error={nameError}
          autoComplete="off"
        />
        {clash?.kind === 'archived' && onRestoreIt ? (
          <div>
            <Button variant="secondary" size="s" loading={restoring} onClick={() => void restoreIt()} disabled={!online}>
              RESTORE IT
            </Button>
          </div>
        ) : null}
      </div>

      {locked && edit ? (
        <LockedLine label="TYPE" value={kindName(edit.exercise.kind)} note={lockedTypeNote(edit.usage)} />
      ) : (
        <RadioTiles label="TYPE" layout="two" options={KIND_OPTIONS} value={kind} onChange={setKind} />
      )}

      {effectiveKind === 'bodyweight' ? (
        <Switch
          label="Extra weight possible (+ kg)"
          checked={allowsAdded}
          onChange={setAllowsAdded}
          disabled={addedLocked}
          hint={addedLocked ? "Can't turn off: sets with extra weight may exist." : undefined}
        />
      ) : null}

      {effectiveKind === 'cardio' ? (
        locked ? (
          <LockedLine label="DISTANCE" value={distanceName(effectiveMetric)} />
        ) : (
          <RadioTiles label="DISTANCE" layout="two" options={DISTANCE_OPTIONS} value={metric} onChange={setMetric} />
        )
      ) : null}

      {/* Cardio is always in the group 'cardio', so it has no group tiles */}
      {effectiveKind !== 'cardio' ? <RadioTiles label="MUSCLE GROUP" layout="three" options={muscleOptions(groups)} value={group} onChange={setGroup} /> : null}

      {edit ? <p className="type-body-s text-text-low">Changes show in all your past workouts.</p> : null}

      {formError ? (
        <p role="alert" className="type-body-s text-danger">
          {formError}
        </p>
      ) : null}

      {!online ? (
        <p role="status" className="type-body-s rounded-m bg-surface-2 px-3.5 py-2.5 text-text-mid">
          {edit ? "You're offline. Saving needs a connection." : "You're offline. Creating needs a connection."}
        </p>
      ) : null}

      <div className={sheet ? 'flex flex-col gap-2' : 'flex gap-2'}>
        <Button type="submit" variant={sheet ? 'primary' : 'secondary'} size={sheet ? 'l' : 'm'} loading={saving} disabled={!canSubmit} className={sheet ? 'w-full' : ''}>
          {edit ? 'SAVE' : 'CREATE'}
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          CANCEL
        </Button>
      </div>
    </form>
  )
}
