import { useCallback, useEffect, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { SheetBack, useSheetOrigin } from '../../components/SheetBack'
import { usePrefs } from '../../lib/prefs'
import { removeKey } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { useSignedIn } from '../auth/useAuth'
import { entryAt, formatKg, useBodyWeightLog } from '../profile/bodyWeight'
import { LAST_SETS_KEY, LAST_WORKOUT_KEY, toSetValues } from '../exercises/catalog'
import type { ExerciseKind, SetValues } from '../exercises/types'
import { emitWorkoutsChanged, forgetUpload } from './outbox'
import { formatValues } from './suggest'
import { durationMinutes, formatDurationTile, formatVolume, setVolume } from './summary'
import { weekLabel, shortDate } from './week'

const TrashIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </svg>
)

interface Detail {
  id: string
  workoutDate: string
  weekStart: string
  note: string | null
  startedAt: string | null
  finishedAt: string | null
  exercises: { id: string | null; name: string; kind: ExerciseKind; sets: SetValues[] }[]
}

type Row = {
  id: string
  workout_date: string
  week_start: string
  note: string | null
  started_at: string | null
  finished_at: string | null
  workout_sets: {
    position: number
    set_number: number
    reps: number | null
    weight_kg: number | null
    added_weight_kg: number | null
    duration_sec: number | null
    exercise: { id: string; name: string; kind: string } | null
  }[]
}

function toDetail(row: Row): Detail {
  const byPosition = new Map<number, Detail['exercises'][number]>()
  const sorted = [...row.workout_sets].sort((a, b) => a.position - b.position || a.set_number - b.set_number)
  for (const s of sorted) {
    const entry = byPosition.get(s.position) ?? {
      id: s.exercise?.id ?? null,
      name: s.exercise?.name ?? 'Exercise',
      kind: (s.exercise?.kind === 'bodyweight' || s.exercise?.kind === 'timed' ? s.exercise.kind : 'weighted') as ExerciseKind,
      sets: [],
    }
    entry.sets.push(toSetValues(s))
    byPosition.set(s.position, entry)
  }
  return {
    id: row.id,
    workoutDate: row.workout_date,
    weekStart: row.week_start,
    note: row.note,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    exercises: [...byPosition.entries()].sort((a, b) => a[0] - b[0]).map(([, e]) => e),
  }
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="type-display-xs tabular text-text-hi">{value}</p>
      <p className="type-label text-text-mid">{label}</p>
    </div>
  )
}

/** Read-only view of a saved workout with a two-tap delete (spec 06 §4.2). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function WorkoutDetailSheet({ params }: { tab: TabId; params: Record<string, string | undefined> }) {
  const id = params.id ?? ''
  const { closeSheet, openSheet } = useShell()
  const origin = useSheetOrigin()
  const { userId } = useSignedIn()
  const log = useBodyWeightLog(userId)
  const prefs = usePrefs()
  const [detail, setDetail] = useState<Detail | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)

  const load = useCallback(async () => {
    // A malformed id would come back as a database error; it simply does not exist
    if (!UUID.test(id)) return setState('missing')
    if (!supabase) return setState('error')
    const { data, error } = await supabase
      .from('workouts')
      .select(
        'id, workout_date, week_start, title, started_at, finished_at, note, workout_sets(position, set_number, reps, weight_kg, added_weight_kg, duration_sec, exercise:exercises(id, name, kind, muscle_group))',
      )
      .eq('id', id)
      .maybeSingle()
    if (error) return setState('error')
    if (!data) return setState('missing')
    setDetail(toDetail(data as unknown as Row))
    setState('ready')
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const remove = async () => {
    if (!supabase || deleting) return
    setDeleting(true)
    setDeleteError(false)
    const { error } = await supabase.from('workouts').delete().eq('id', id).select('id')
    setDeleting(false)
    // 0 rows means it is already gone: that is a success too
    if (error) return setDeleteError(true)
    // "Last time" and "repeat last" may point at the deleted workout: they refetch on next use
    removeKey(LAST_SETS_KEY)
    removeKey(LAST_WORKOUT_KEY)
    forgetUpload(id)
    emitWorkoutsChanged()
    closeSheet()
  }

  if (state === 'loading') {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <div className="h-16 rounded-m bg-surface-2" />
        <div className="h-32 rounded-m bg-surface-2" />
      </div>
    )
  }
  if (state === 'missing') return <p className="type-body-m text-text-mid">This workout doesn't exist anymore.</p>
  if (state === 'error' || !detail) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="type-body-m text-text-mid">Couldn't load this workout.</p>
        <Button variant="secondary" size="m" onClick={() => void load()}>
          TRY AGAIN
        </Button>
      </div>
    )
  }

  const sets = detail.exercises.reduce((n, e) => n + e.sets.length, 0)
  // Volume uses the body weight in effect at the workout's date (spec 07 §9.7)
  const bodyEntry = entryAt(log.entries, detail.workoutDate)
  const volume = detail.exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + setVolume(set, bodyEntry?.kg ?? null), 0), 0)
  const hasTimes = prefs.showTimes && detail.startedAt && detail.finishedAt
  const duration = hasTimes ? formatDurationTile(durationMinutes(detail.startedAt!, detail.finishedAt!)) : null
  const hasBodyweight = detail.exercises.some((e) => e.kind === 'bodyweight')
  const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

  return (
    <div className="flex flex-col gap-5 pb-2">
      <SheetBack origin={origin} />
      <p className="type-body-m text-text-mid">
        {shortDate(detail.workoutDate)} · {weekLabel(detail.workoutDate)}
        {hasTimes ? ` · ${clock(detail.startedAt!)} – ${clock(detail.finishedAt!)}` : ''}
      </p>

      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {duration ? <Tile label="DURATION" value={`${duration.value} ${duration.unit}`} /> : null}
        <Tile label="SETS" value={String(sets)} />
        {volume > 0 ? <Tile label="VOLUME" value={`${formatVolume(volume)} KG`} /> : null}
        <Tile label="EXERCISES" value={String(detail.exercises.length)} />
      </div>
      {hasBodyweight && bodyEntry ? (
        <p className="type-body-s -mt-2 text-text-low">Volume includes your body weight of {formatKg(bodyEntry.kg)} kg.</p>
      ) : null}

      <div className="flex flex-col gap-4">
        {detail.exercises.map((e, i) => (
          <section key={`${e.name}-${i}`}>
            <h3 className="type-title-s text-text-hi">
              {e.id ? (
                // Opens the exercise's progress; the sheet offers ‹ WORKOUT to come back (spec 07 §3.1)
                <button type="button" className="pressable text-left" onClick={() => openSheet('exercise', e.id ?? undefined, { from: { sheet: 'workout', param: id } })}>
                  {e.name}
                </button>
              ) : (
                e.name
              )}
            </h3>
            {e.sets.map((s, n) => (
              <p key={n} className="type-body-m tabular flex gap-4 text-text-mid">
                <span className="w-4 text-text-low">{n + 1}</span>
                <span>{formatValues(s, e.kind)}</span>
              </p>
            ))}
          </section>
        ))}
      </div>

      {detail.note ? (
        <div>
          <p className="type-label text-text-mid">NOTE</p>
          <p className="type-body-m text-text-hi">{detail.note}</p>
        </div>
      ) : null}

      <div className="flex flex-col items-start gap-2">
        <ArmedButton label="DELETE WORKOUT" armedLabel="TAP AGAIN TO DELETE" icon={<TrashIcon />} loading={deleting} onConfirm={() => void remove()} />
        {deleteError ? <p className="type-body-s text-danger">Couldn't delete. Check your connection.</p> : null}
      </div>
    </div>
  )
}
