/**
 * LOG CARDIO quick sheet (spec 12 §6.1): a standalone run, ride or swim in a few taps.
 * SAVE writes one workout with one entry through the normal outbox, so it also works offline.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { Button } from '../../components/Button'
import { MorphLabel } from '../../components/MorphLabel'
import { SegmentedControl } from '../../components/SegmentedControl'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, prefersReducedMotion, sequence } from '../../lib/motion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useSignedIn } from '../auth/useAuth'
import { useCatalog } from '../exercises/useCatalog'
import type { CatalogExercise, SetValues } from '../exercises/types'
import { markWorkoutSaved } from '../goals/saveEvent'
import { useDraft } from '../workouts/draft'
import { saveToOutbox, type OutboxItem, type SaveWorkoutPayload } from '../workouts/outbox'
import { EMPTY_BESTS, liveRecordSet, recordHeadline } from '../progress/records'
import { applyWorkoutToRecords, refreshRecordsOnce, useRecords } from '../progress/useRecords'
import { useToday } from '../workouts/useToday'
import { addDays, deviceTimeZone, weekStartOf, weekdayName } from '../workouts/week'
import { CardioInputs } from './CardioInputs'
import { describeDistance, describeIntensity, describeTime, formatDistance, formatEntryTime, formatIntensity } from './format'
import { INDOOR_LABELS, indoorDefault } from './indoor'
import { cardioMeta } from './meta'
import { hasDistance, isImplausiblyFast } from './pace'
import { CARDIO_DEFAULT_SEC } from '../workouts/suggest'

/** Form state kept for the app session if the sheet is closed without saving (spec 6.1); cleared after SAVE. */
interface Memory {
  exerciseId: string
  distanceM: number | null
  durationSec: number
  indoor: boolean | null
  dayIndex: number | null
}
let memory: Memory | null = null

const SHEET_ERROR = "Couldn't save. Check your connection."

export function CardioSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const { closeSheet } = useShell()
  const draft = useDraft(userId)
  const today = useToday()
  const reduced = useReducedMotion()
  const catalog = useCatalog(userId)
  const records = useRecords(userId)

  useEffect(() => refreshRecordsOnce(userId), [userId])

  // Cardio activities, most recently used first, then catalog order; own activities come after the globals (YOURS)
  const activities = useMemo(() => {
    const cardio = catalog.rows.filter((e) => e.kind === 'cardio')
    const dateOf = (e: CatalogExercise) => catalog.lastSets[e.id]?.date ?? ''
    const used = cardio.filter((e) => dateOf(e)).sort((a, b) => (dateOf(a) < dateOf(b) ? 1 : -1))
    const rest = cardio.filter((e) => !dateOf(e))
    return [...used, ...rest]
  }, [catalog.rows, catalog.lastSets])

  const [exerciseId, setExerciseId] = useState<string | null>(memory?.exerciseId ?? null)
  // First time (nothing logged yet) Running is preselected; afterwards the last used activity leads the list
  const fallback = activities[0] && catalog.lastSets[activities[0].id] ? activities[0] : (activities.find((e) => e.slug === 'running') ?? activities[0])
  const exercise = activities.find((e) => e.id === exerciseId) ?? fallback ?? null
  const metric = exercise?.cardioMetric ?? 'time'
  const option = exercise?.indoorOption ?? null
  const last = exercise ? catalog.lastSets[exercise.id] : undefined
  const lastEntry: SetValues | undefined = last?.sets[0]

  // Days: today and earlier days of this week (spec 12 Q13)
  const weekStart = weekStartOf(today)
  const days = useMemo(() => {
    const list: string[] = []
    for (let d = today; d >= weekStart; d = addDays(d, -1)) list.push(d)
    return list
  }, [today, weekStart])
  const [dayIndex, setDayIndex] = useState<number>(memory?.dayIndex ?? 0)
  const day = days[Math.min(dayIndex, days.length - 1)]

  // Values: untouched = follow last time (or the defaults); touched = the user's
  const [touched, setTouched] = useState<{ distanceM: number | null; durationSec: number; indoor: boolean | null } | null>(
    memory && exercise && memory.exerciseId === exercise.id ? { distanceM: memory.distanceM, durationSec: memory.durationSec, indoor: memory.indoor } : null,
  )
  const base = {
    distanceM: hasDistance(metric) ? (lastEntry?.distanceM ?? null) : null,
    durationSec: lastEntry?.durationSec ?? CARDIO_DEFAULT_SEC,
    indoor: option ? (lastEntry?.indoor ?? indoorDefault(option)) : null,
  }
  const values = touched ?? base

  const update = (next: Partial<typeof values>) => {
    const merged = { ...values, ...next }
    setTouched(merged)
    if (exercise) memory = { exerciseId: exercise.id, ...merged, dayIndex }
  }

  // C4: the inputs block crossfades (opacity only) while the field set changes
  const blockRef = useRef<HTMLDivElement>(null)
  const firstBlock = useRef(true)
  useGSAP(
    () => {
      const el = blockRef.current
      if (!el) return
      if (firstBlock.current) {
        firstBlock.current = false
        return
      }
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [exercise?.id], revertOnUpdate: false },
  )

  const pickActivity = (e: CatalogExercise) => {
    setExerciseId(e.id)
    setTouched(null)
    memory = null
  }

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [recordText, setRecordText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  // C6: the gold line eases in (opacity only with reduced motion)
  const recordRef = useRef<HTMLParagraphElement>(null)
  useGSAP(
    () => {
      const el = recordRef.current
      if (!el || !recordText) return
      gsap.fromTo(
        el,
        { opacity: 0, y: reduced || prefersReducedMotion() ? 0 : sequence.cardio.prEnterY },
        { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy },
      )
    },
    { dependencies: [recordText, reduced], revertOnUpdate: false },
  )

  if (draft) return <Navigate to="/workout" replace state={{ inApp: true }} />

  const distanceM = hasDistance(metric) ? values.distanceM : null
  const intensity = formatIntensity(values.durationSec, distanceM, metric)
  const spokenIntensity = describeIntensity(values.durationSec, distanceM, metric)
  const tooFast = distanceM ? isImplausiblyFast(exercise?.slug, values.durationSec, distanceM) : false
  const lastText = lastEntry
    ? `Last time · ${weekdayName(last!.date ?? today)} · ${[lastEntry.distanceM ? formatDistance(lastEntry.distanceM, metric) : '', formatEntryTime(lastEntry.durationSec ?? 0)].filter(Boolean).join(' · ')}`
    : 'First time'

  const dayLabel = (d: string, i: number) => (i === 0 ? 'TODAY' : d === addDays(today, -1) ? 'YESTERDAY' : weekdayName(d).toUpperCase())
  const mondayOnly = days.length === 1

  // Did this entry beat the best before it? The first session is the baseline (spec 12 §11.3)
  // Same rule as the focus screen and the SQL: liveRecordSet (first session = baseline, strict >)
  const recordOf = (): string | null => {
    if (!exercise) return null
    const entry: SetValues = { reps: null, weightKg: null, addedWeightKg: null, durationSec: values.durationSec, distanceM, indoor: null }
    const live = liveRecordSet(records.byExercise?.[exercise.id] ?? EMPTY_BESTS, [entry], 'cardio', false, metric)
    if (!live) return null
    const type = live.types[0]
    return recordHeadline({ type, value: type === 'distance' ? (distanceM ?? 0) : values.durationSec, reps: null }, 'cardio', metric)
  }

  const save = async () => {
    if (!exercise || saving || saved || values.durationSec <= 0) return
    setError(null)
    setSaving(true)
    const record = recordOf()
    const now = new Date()
    const set = {
      reps: null,
      weight_kg: null,
      added_weight_kg: null,
      duration_sec: values.durationSec,
      distance_m: distanceM,
      indoor: option ? (values.indoor ?? indoorDefault(option)) : null,
      logged_at: now.toISOString(),
    }
    const payload: SaveWorkoutPayload = {
      id: crypto.randomUUID(),
      workout_date: day,
      time_zone: deviceTimeZone(),
      title: null,
      note: null,
      started_at: null,
      finished_at: null,
      routine_id: null,
      exercises: [{ exercise_id: exercise.id, sets: [set] }],
    }
    const item: OutboxItem = {
      userId,
      payload,
      title: exercise.name,
      meta: cardioMeta([{ name: exercise.name, metric, entries: 1, distanceM, durationSec: values.durationSec }], true),
      weekStart: weekStartOf(day),
      status: 'pending',
    }
    const { queued, sending } = saveToOutbox(item)
    const result = await sending
    setSaving(false)
    if (!queued && result === 'pending') {
      setError(SHEET_ERROR)
      return
    }
    // Merged only now that the entry exists (queued or saved), so the next entry compares against it
    applyWorkoutToRecords(userId, [{ exerciseId: exercise.id, sets: [{ reps: null, weightKg: null, addedWeightKg: null, durationSec: set.duration_sec, distanceM, indoor: set.indoor }], cardioMetric: metric }], day)
    markWorkoutSaved(payload.id, weekStartOf(day))
    memory = null
    const spoken = `${exercise.name} saved: ${distanceM ? `${describeDistance(distanceM, metric)} in ` : ''}${describeTime(values.durationSec)}.`
    setSaved(record ? `${spoken} New record: ${record.toLowerCase()}.` : spoken)
    setRecordText(record ? `NEW RECORD · ${record.toUpperCase()}` : null)
    timer.current = setTimeout(() => closeSheet(), (record ? sequence.cardio.prHold : sequence.focus.savedHold) * 1000)
  }

  return (
    <div className="flex flex-col gap-5 pb-2">
      <div className="flex flex-col gap-2">
        <p className="type-label text-text-mid">ACTIVITY</p>
        <div role="group" aria-label="Activity" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {activities.map((e) => (
            <Button
              key={e.id}
              variant="secondary"
              size="s"
              aria-pressed={exercise?.id === e.id}
              className={`shrink-0 ${exercise?.id === e.id ? 'bg-surface-3' : ''}`}
              onClick={() => pickActivity(e)}
            >
              {e.name}
              {e.userId ? <span className="type-label-s ml-2 text-text-low">YOURS</span> : null}
            </Button>
          ))}
        </div>
      </div>

      {exercise ? (
        <div ref={blockRef} className="flex flex-col gap-4">
          {option ? (
            <SegmentedControl
              label="Where"
              value={values.indoor ? 'in' : 'out'}
              options={[
                { value: 'out', label: INDOOR_LABELS[option][0] },
                { value: 'in', label: INDOOR_LABELS[option][1] },
              ]}
              onChange={(v) => update({ indoor: v === 'in' })}
            />
          ) : null}
          <CardioInputs
            metric={metric}
            distanceM={distanceM}
            durationSec={values.durationSec}
            onChange={(v) => update({ distanceM: v.distanceM, durationSec: v.durationSec })}
          />
          <div className="flex flex-col gap-1">
            {intensity ? (
              <p className="type-label text-text-mid">
                <span aria-hidden="true">{intensity}</span>
                <span className="sr-only">{spokenIntensity}</span>
              </p>
            ) : null}
            {tooFast ? <p className="type-body-s text-text-mid">That&apos;s very fast. Check distance and time.</p> : null}
            <p className="type-body-s text-text-low">{lastText}</p>
          </div>
        </div>
      ) : (
        <p className="type-body-m text-text-mid">Loading activities…</p>
      )}

      <div className="flex flex-col gap-2">
        <p className="type-label text-text-mid">DAY</p>
        <div role="group" aria-label="Day" className="flex flex-wrap gap-2">
          {days.map((d, i) => (
            <Button
              key={d}
              variant="secondary"
              size="s"
              aria-pressed={i === dayIndex}
              className={i === dayIndex ? 'bg-surface-3' : ''}
              onClick={() => {
                setDayIndex(i)
                if (memory) memory = { ...memory, dayIndex: i }
              }}
            >
              {dayLabel(d, i)}
            </Button>
          ))}
        </div>
        <p className="type-body-s text-text-low">{mondayOnly ? 'Only today: last week is closed.' : 'Only days of this week.'}</p>
      </div>

      <div className="flex flex-col gap-2">
        {recordText ? (
          <p ref={recordRef} className="type-label text-center text-accent">
            {recordText}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="type-body-s text-center text-text-mid">
            {error}
          </p>
        ) : null}
        <Button
          variant="primary"
          size="l"
          className="w-full"
          disabled={!exercise || values.durationSec <= 0}
          loading={saving}
          onClick={() => void save()}
        >
          <MorphLabel active={saved !== null} idle="SAVE" done="SAVED" />
        </Button>
        <p role="status" aria-live="polite" className="sr-only">
          {saved}
        </p>
      </div>
    </div>
  )
}
