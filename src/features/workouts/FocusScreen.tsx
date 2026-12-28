import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { whenSplashLeaving } from '../../app/splash'
import { AXIS_LOCK_PX, FLICK_VELOCITY, STRIP_COMMIT_PX, STRIP_OVERDRAG, createVelocityTracker, rubberBand } from '../../animations/gesture'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { HoldToLogButton, type HoldToLogHandle } from '../../components/HoldToLogButton'
import { RestSlot } from '../../components/RestTimer'
import { RollingNumber } from '../../components/RollingNumber'
import { SetChip } from '../../components/SetChip'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Stepper } from '../../components/Stepper'
import { CardioInputs } from '../cardio/CardioInputs'
import { describeIntensity, formatIntensity } from '../cardio/format'
import { INDOOR_LABELS } from '../cardio/indoor'
import { isImplausiblyFast } from '../cardio/pace'
import { formatClock } from '../../lib/format'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { writeRestSec } from '../exercises/catalog'
import { useCacheValue } from '../../lib/cacheStore'
import type { SetValues } from '../exercises/types'
import { liveRecordSet, prTypeName, spokenRecord, type Bests } from '../progress/records'
import { recordsStore } from '../progress/useRecords'
import {
  MAX_SETS_PER_EXERCISE,
  MAX_TOTAL_SETS,
  deleteSet,
  editSet,
  logSet,
  setCurrent,
  setPending,
  totalSets,
  updateDraft,
  useDraftSaveFailing,
  type DraftExercise,
  type WorkoutDraft,
} from './draft'
import { ExerciseTrack } from './ExerciseTrack'
import {
  ADDED_MAX,
  REPS_MAX,
  SECONDS_MAX,
  SECONDS_MIN,
  SECONDS_STEP,
  WEIGHT_GRID,
  WEIGHT_MAX,
  WEIGHT_STEP,
  cardioContext,
  describeValues,
  formatLastTime,
  formatValues,
  lastTimeFor,
  normalizeForExercise,
  normalizeValues,
  suggestValues,
} from './suggest'
import { clockText, clockVisible, useElapsed } from './clock'
import { lockState } from './week'

const ChevronDown = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9l6 6 6-6" />
  </svg>
)
const ChevronLeft = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 6l-6 6 6 6" />
  </svg>
)
const ChevronRight = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 6l6 6-6 6" />
  </svg>
)
const CheckIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5l3.2 3L13 4.5" />
  </svg>
)

export interface FocusScreenProps {
  /** Set to true right before an instant exercise jump (overview row): no slide (F5). */
  instantRef: RefObject<boolean>
  draft: WorkoutDraft
  userId: string
  /** An overview or add sheet is open: arrow keys must not switch exercises then. */
  sheetOpen: boolean
  onOpenSheet: (id: 'overview' | 'add') => void
}

interface Live {
  key: string
  values: SetValues
}

/** The focus screen (spec 06 §4.4): one exercise at a time, logging with one hold. */
export function FocusScreen({ draft, userId, sheetOpen, onOpenSheet, instantRef }: FocusScreenProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const prefs = usePrefs()
  const reduced = useReducedMotion()
  const saveFailing = useDraftSaveFailing()
  const holdRef = useRef<HoldToLogHandle>(null)
  const rootRef = useRef<HTMLElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const [editing, setEditing] = useState<number | null>(null)
  // Render paths read this state; event handlers read the ref, which merges two patches made in one event
  // before React renders (state and ref always hold the same object after a change)
  const [live, setLive] = useState<Live | null>(null)
  const liveRef = useRef<Live | null>(null)
  const [busy, setBusy] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [justLogged, setJustLogged] = useState<string | null>(null)

  // All-time bests from before this workout; without them there is no live PR (spec 07 §4.5)
  const recordsCache = useCacheValue(recordsStore, userId)

  const count = draft.exercises.length
  const index = Math.min(draft.current, Math.max(count - 1, 0))
  const ex: DraftExercise | undefined = draft.exercises[index]

  // ---- values of the visible exercise ----
  const liveKey = ex ? `${ex.exerciseId}|${ex.sets.length}|${editing}` : ''
  const baseValues = (e: DraftExercise, edit: number | null): SetValues =>
    normalizeForExercise(e, edit !== null && e.sets[edit] ? e.sets[edit] : suggestValues(e))
  const valuesFrom = (source: Live | null): SetValues => {
    if (!ex) return normalizeValues('weighted', false, { reps: null, weightKg: null, addedWeightKg: null, durationSec: null })
    return source?.key === liveKey ? source.values : baseValues(ex, editing)
  }
  const valuesFor = (e: DraftExercise, i: number): SetValues => (i === index ? valuesFrom(live) : baseValues(e, null))

  const changeValues = (patch: Partial<SetValues>) => {
    const next = { key: liveKey, values: { ...valuesFrom(liveRef.current), ...patch } }
    liveRef.current = next
    setLive(next)
  }
  // Persist the user's values (not while editing a logged set): a reload keeps them (spec 06 §9.3)
  const settleValues = () => {
    if (editing === null && ex) {
      const values = valuesFrom(liveRef.current)
      updateDraft((d) => setPending(d, index, values))
    }
  }

  // ---- navigation between exercises ----
  const goTo = (target: number, instant = false) => {
    if (target < 0 || target >= count || target === index || editing !== null) return
    instantRef.current = instant
    updateDraft((d) => setCurrent(d, target))
  }

  // Arrow keys switch exercises, instantly (keyboard actions never animate)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (sheetOpen || editing !== null) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [role="spinbutton"], [data-swipe-ignore]')) return
      goTo(index + (event.key === 'ArrowRight' ? 1 : -1), true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Announce the exercise after a switch, and keep focus from falling into an inert slide
  const lastAnnounced = useRef(index)
  useEffect(() => {
    if (lastAnnounced.current === index || !ex) return
    lastAnnounced.current = index
    setAnnounce(
      ex.kind === 'cardio'
        ? `Exercise ${index + 1} of ${count}: ${ex.name}.`
        : `Exercise ${index + 1} of ${count}: ${ex.name}. Set ${Math.min(ex.sets.length + 1, ex.targetSets)} of ${ex.targetSets}.`,
    )
    const active = document.activeElement
    if (!active || active === document.body || active.closest('[inert]')) {
      rootRef.current?.querySelector<HTMLElement>('[data-active-title]')?.focus({ preventScroll: true })
    }
  }, [index, ex, count])

  // ---- logging ----
  // The week may end while a finger is down or a sheet is open: nothing changes after the boundary
  const closeIfLocked = (): boolean => {
    if (lockState(draft, new Date()) === 'open') return false
    navigate('/workout/summary', { replace: true, state: { inApp: true, lockSwitch: true } })
    return true
  }

  const onLog = () => {
    if (!ex) return
    if (closeIfLocked()) return
    const now = new Date()
    const values = normalizeForExercise(ex, valuesFrom(liveRef.current))
    liveRef.current = null
    setLive(null)
    setJustLogged(`${ex.exerciseId}|${ex.sets.length}`)
    updateDraft((d) => {
      const logged = logSet(d, index, values, now)
      // Rest starts after every logged set (times on only); a cardio entry is not a set between sets
      return prefs.showTimes && ex.kind !== 'cardio'
        ? { ...logged, rest: { endsAt: new Date(now.getTime() + ex.restSec * 1000).toISOString(), totalSec: ex.restSec, exerciseId: ex.exerciseId } }
        : logged
    })
    // F8: the check stays a moment, then the button resets for the next set
    window.setTimeout(() => holdRef.current?.reset(), sequence.focus.checkHold * 1000)
  }

  const saveEdit = () => {
    if (editing === null || closeIfLocked()) return
    const values = normalizeForExercise(ex!, valuesFrom(liveRef.current))
    if (ex!.kind === 'cardio' && !((values.durationSec ?? 0) > 0)) return // a cardio entry needs a time
    const at = editing
    setEditing(null)
    liveRef.current = null
    setLive(null)
    updateDraft((d) => editSet(d, index, at, values))
  }
  const removeSet = () => {
    if (editing === null || closeIfLocked()) return
    const at = editing
    setEditing(null)
    liveRef.current = null
    setLive(null)
    updateDraft((d) => deleteSet(d, index, at))
  }
  const cancelEdit = () => {
    setEditing(null)
    liveRef.current = null
    setLive(null)
  }
  // Esc cancels edit mode
  useEffect(() => {
    if (editing === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !sheetOpen) cancelEdit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ---- rest timer (times on) ----
  // Turning times off ends a running rest silently
  useEffect(() => {
    if (!prefs.showTimes && draft.rest) updateDraft((d) => ({ ...d, rest: null }))
  }, [prefs.showTimes, draft.rest])

  const adjustRest = (delta: number) => {
    const rest = draft.rest
    if (!rest || !ex) return
    const endsAt = new Date(new Date(rest.endsAt).getTime() + delta * 1000)
    const total = Math.min(Math.max(rest.totalSec + delta, 15), 600)
    // The rest belongs to the exercise whose set started it, even after switching away
    const found = rest.exerciseId ? draft.exercises.findIndex((e) => e.exerciseId === rest.exerciseId) : -1
    const ownerIndex = found >= 0 ? found : index
    const owner = draft.exercises[ownerIndex]
    const restSec = Math.min(Math.max(owner.restSec + delta, 15), 600)
    writeRestSec(userId, owner.exerciseId, restSec)
    updateDraft((d) => ({
      ...d,
      rest: endsAt.getTime() <= Date.now() ? null : { ...rest, endsAt: endsAt.toISOString(), totalSec: total },
      exercises: d.exercises.map((e, i) => (i === ownerIndex ? { ...e, restSec } : e)),
    }))
  }
  const endRest = () => updateDraft((d) => ({ ...d, rest: null }))

  // ---- clock (times on): hidden when the workout started on an earlier day ----
  const clockOn = clockVisible(draft.startedAt, prefs.showTimes)
  const elapsed = useElapsed(draft.startedAt, clockOn)

  // ---- entrance (F1) ----
  useGSAP(
    () => {
      const groups = [topRef.current, areaRef.current, bottomRef.current].filter((g): g is HTMLDivElement => g !== null)
      let cancelled = false
      gsap.set(groups, { opacity: 0 })
      void whenSplashLeaving().then(() => {
        if (cancelled) return
        groups.forEach((group, i) =>
          gsap.fromTo(
            group,
            reduced ? { opacity: 0 } : { opacity: 0, y: sequence.focus.enterY },
            {
              opacity: 1,
              y: 0,
              duration: reduced ? duration.fast : duration.base,
              delay: reduced ? 0 : sequence.focus.enterDelays[i],
              ease: ease.snappy,
              clearProps: 'transform,opacity',
            },
          ),
        )
      })
      return () => {
        cancelled = true
        gsap.set(groups, { clearProps: 'transform,opacity' })
      }
    },
    { dependencies: [], scope: rootRef },
  )

  // ---- leaving ----
  const leave = () => {
    cancelEdit()
    const inApp = (location.state as { inApp?: boolean } | null)?.inApp === true
    if (inApp) navigate(-1)
    else navigate('/today', { replace: true })
  }
  const finish = () => navigate('/workout/summary', { state: { inApp: true } })

  // ---- strip: swipe up opens the overview (F14) ----
  const handleRef = useRef<HTMLButtonElement>(null)
  const stripDrag = useRef<{ id: number; y: number; moved: boolean; tracker: ReturnType<typeof createVelocityTracker> } | null>(null)
  const suppressTap = useRef(false)
  const onStripDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' || !event.isPrimary || stripDrag.current) return
    const tracker = createVelocityTracker()
    tracker.add(event.clientY, event.timeStamp)
    stripDrag.current = { id: event.pointerId, y: event.clientY, moved: false, tracker }
  }
  const onStripMove = (event: PointerEvent<HTMLButtonElement>) => {
    const s = stripDrag.current
    if (!s || s.id !== event.pointerId) return
    const dy = event.clientY - s.y
    if (!s.moved) {
      if (Math.abs(dy) < AXIS_LOCK_PX) return
      s.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    s.tracker.add(event.clientY, event.timeStamp)
    // Only upwards; the handle is lifted with rising resistance
    if (handleRef.current) gsap.set(handleRef.current, { y: dy < 0 ? rubberBand(dy, STRIP_OVERDRAG) : 0 })
  }
  const onStripUp = (event: PointerEvent<HTMLButtonElement>) => {
    const s = stripDrag.current
    if (!s || s.id !== event.pointerId) return
    stripDrag.current = null
    if (!s.moved) return
    suppressTap.current = true
    window.setTimeout(() => (suppressTap.current = false), 400)
    const dy = event.clientY - s.y
    s.tracker.add(event.clientY, event.timeStamp)
    const v = event.type === 'pointercancel' ? 0 : s.tracker.velocity(event.timeStamp)
    const open = dy <= -STRIP_COMMIT_PX || v <= -FLICK_VELOCITY
    if (handleRef.current) {
      gsap.to(handleRef.current, { y: 0, duration: reduced ? 0 : duration.fast, ease: ease.snappy })
    }
    if (open) onOpenSheet('overview')
  }

  const emptyWorkout = count === 0

  // ---- slide content ----
  const renderSlide = (i: number) => {
    const e = draft.exercises[i]
    const isCurrent = i === index
    const values = valuesFor(e, i)
    const n = Math.min(e.sets.length + 1, Math.max(e.targetSets, e.sets.length + 1))
    const done = e.sets.length >= e.targetSets
    const cardio = cardioContext(e)
    const lastRef = cardio ? (e.last[0] ?? null) : lastTimeFor(e, e.sets.length + 1)
    const setLabel = editing !== null && isCurrent ? `EDITING ${cardio ? 'ENTRY' : 'SET'} ${editing + 1}` : null
    const longName = e.name.length > 22
    const dumbbell = /^dumbbell/i.test(e.name)

    return (
      <div className="flex h-full flex-col gap-3 pt-2">
        <h1
          tabIndex={-1}
          data-active-title={isCurrent || undefined}
          className={`${longName ? 'type-display-m' : 'type-display-l [@media(max-height:699px)]:type-display-m'} text-text-hi [overflow-wrap:anywhere] [text-wrap:balance] line-clamp-2`}
        >
          {e.name}
        </h1>

        <div className="flex items-baseline justify-between gap-3">
          <p className="type-label flex items-center gap-1 text-text-hi">
            {setLabel ? (
              setLabel
            ) : cardio ? (
              e.sets.length === 0 ? (
                <span>ENTRY 1</span>
              ) : (
                <>
                  <span>{e.sets.length} LOGGED</span>
                  <CheckIcon />
                </>
              )
            ) : done ? (
              <>
                <span>
                  {e.sets.length} / {e.targetSets} · DONE
                </span>
                <CheckIcon />
              </>
            ) : (
              <>
                <span>SET</span>
                <RollingNumber value={n} />
                <span>/ {e.targetSets}</span>
              </>
            )}
          </p>
          <p className="type-label text-right text-text-mid">
            {lastRef ? (cardio ? `LAST ${formatLastTime(lastRef, e.kind, cardio).toUpperCase()}` : `LAST TIME ${formatLastTime(lastRef, e.kind)}`) : 'FIRST TIME'}
          </p>
        </div>

        {/* Logged sets: a row of chips that scrolls on its own and never starts an exercise swipe */}
        <SetChips
          exercise={e}
          selected={isCurrent ? editing : null}
          justLogged={justLogged}
          bests={recordsCache?.byExercise[e.exerciseId]}
          disabled={!isCurrent}
          onEdit={(at) => {
            liveRef.current = null
            setLive(null)
            setEditing(at)
          }}
        />

        <div className="flex flex-col gap-3">
          {e.kind === 'weighted' ? (
            <div className="grid grid-cols-2 gap-4">
              <Stepper
                layout="column"
                label="WEIGHT"
                name="weight"
                unit="KG"
                unitName="kilograms"
                value={values.weightKg ?? 20}
                step={WEIGHT_STEP}
                grid={WEIGHT_GRID}
                min={0}
                max={WEIGHT_MAX}
                editable
                autoRepeat
                disabled={!isCurrent}
                onChange={(weightKg) => changeValues({ weightKg })}
                onSettled={settleValues}
              />
              <Stepper
                layout="column"
                label="REPS"
                name="reps"
                unit=""
                unitName="reps"
                value={values.reps ?? 8}
                step={1}
                min={1}
                max={REPS_MAX}
                editable
                autoRepeat
                disabled={!isCurrent}
                onChange={(reps) => changeValues({ reps })}
                onSettled={settleValues}
              />
            </div>
          ) : null}
          {e.kind === 'bodyweight' ? (
            <>
              <Stepper
                label="REPS"
                name="reps"
                unit=""
                unitName="reps"
                value={values.reps ?? 10}
                step={1}
                min={1}
                max={REPS_MAX}
                editable
                autoRepeat
                disabled={!isCurrent}
                onChange={(reps) => changeValues({ reps })}
                onSettled={settleValues}
              />
              {e.allowsAddedWeight ? (
                <Stepper
                  layout="compact"
                  label="+ KG"
                  name="extra weight"
                  unit="KG"
                  unitName="kilograms"
                  value={values.addedWeightKg ?? 0}
                  step={WEIGHT_STEP}
                  grid={WEIGHT_GRID}
                  min={0}
                  max={ADDED_MAX}
                  editable
                  autoRepeat
                  disabled={!isCurrent}
                  valueText={(v) => `plus ${v} kilograms`}
                  onChange={(v) => changeValues({ addedWeightKg: v === 0 ? null : v })}
                  onSettled={settleValues}
                />
              ) : null}
            </>
          ) : null}
          {e.kind === 'timed' ? (
            <Stepper
              label="TIME"
              name="time"
              unit=""
              unitName="seconds"
              value={values.durationSec ?? 30}
              step={SECONDS_STEP}
              grid={1}
              min={SECONDS_MIN}
              max={SECONDS_MAX}
              format={formatClock}
              valueText={(v) => `${v} seconds`}
              editable
              autoRepeat
              disabled={!isCurrent}
              onChange={(durationSec) => changeValues({ durationSec })}
              onSettled={settleValues}
            />
          ) : null}
          {cardio ? (
            <>
              {e.indoorOption ? (
                // a tap target inside the sliding area: it must never start an exercise swipe
                <div data-swipe-ignore>
                  <SegmentedControl
                    label="Where"
                    value={values.indoor ? 'in' : 'out'}
                    options={[
                      { value: 'out', label: INDOOR_LABELS[e.indoorOption][0] },
                      { value: 'in', label: INDOOR_LABELS[e.indoorOption][1] },
                    ]}
                    onChange={(v) => {
                      changeValues({ indoor: v === 'in' })
                      settleValues()
                    }}
                  />
                </div>
              ) : null}
              <CardioInputs
                metric={cardio.metric}
                distanceM={values.distanceM ?? null}
                durationSec={values.durationSec ?? 0}
                onChange={(v) => changeValues(v)}
                onSettled={settleValues}
              />
              <CardioHints exercise={e} values={values} />
            </>
          ) : null}
          {dumbbell && e.kind === 'weighted' ? <p className="type-body-s text-center text-text-low">per dumbbell</p> : null}
        </div>
      </div>
    )
  }

  const next = draft.exercises[index + 1]
  const exerciseFull = ex ? ex.sets.length >= MAX_SETS_PER_EXERCISE : false
  const workoutFull = totalSets(draft) >= MAX_TOTAL_SETS
  const setsLeft = exerciseFull || workoutFull
  const nextSet = ex ? ex.sets.length + 1 : 1
  const target = ex ? ex.targetSets : 0
  const exCardio = ex ? cardioContext(ex) : undefined
  const holdLabel = ex
    ? exCardio
      ? `Log entry, ${describeValues(normalizeForExercise(ex, valuesFrom(live)), ex.kind, exCardio)}`
      : `Log set ${nextSet} of ${Math.max(target, nextSet)}, ${describeValues(normalizeForExercise(ex, valuesFrom(live)), ex.kind)}`
    : 'Log set'
  // If the set about to be logged is a record, the announcement says so (spec 07 §4.5)
  const nextValues = ex ? normalizeForExercise(ex, valuesFrom(live)) : null
  const nextBests = ex ? recordsCache?.byExercise[ex.exerciseId] : undefined
  const nextRecord = ex && nextBests && nextValues ? liveRecordSet(nextBests, [...ex.sets, nextValues], ex.kind, ex.allowsAddedWeight, ex.cardioMetric) : null
  const isNewRecord = !!(ex && nextValues && nextRecord && nextRecord.index === ex.sets.length)
  // a cardio entry needs a time (spec 12 Q5); 0 would make the server refuse the whole workout
  const cardioTimeMissing = !!exCardio && !((nextValues?.durationSec ?? 0) > 0)
  const recordNote =
    ex && nextValues && nextRecord && isNewRecord
      ? ` New record: ${prTypeName(nextRecord.types[0], ex.kind)}, ${spokenRecord(nextRecord.types[0], nextValues, ex.cardioMetric)}.`
      : ''
  const paceNote = exCardio && nextValues ? describeIntensity(nextValues.durationSec, nextValues.distanceM, exCardio.metric) : null
  const holdAnnouncement = ex
    ? exCardio
      ? `Entry logged.${paceNote ? ` ${paceNote}.` : ''}${recordNote}`
      : `Set ${nextSet} logged.${recordNote}${prefs.showTimes ? ` Rest ${ex.restSec} seconds.` : ''}`
    : 'Set logged'

  return (
    <main ref={rootRef} className="px-safe pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-[var(--column-max)] flex-col gap-2 medium:my-[max(0px,calc((100dvh-var(--focus-max-h))/2))] medium:h-[min(100dvh,var(--focus-max-h))] medium:min-h-0">
      {/* Top bar */}
      <div ref={topRef} className="flex h-14 shrink-0 items-center justify-between">
        <Button variant="ghost" size="icon" aria-label="Back to Today. Your workout stays open." icon={<ChevronDown />} onClick={leave} />
        {clockOn ? (
          <span
            role="timer"
            aria-label={`Workout time ${Math.floor(elapsed / 60)} minutes`}
            className="type-display-xs tabular text-text-hi"
          >
            {clockText(elapsed)}
          </span>
        ) : null}
        <Button variant="ghost" size="s" onClick={finish}>
          FINISH
        </Button>
      </div>

      {/* Exercise area */}
      <div ref={areaRef} className="flex min-h-0 flex-1 flex-col">
        {emptyWorkout ? (
          <div className="flex flex-1 flex-col items-start gap-4 pt-2">
            <h1 className="type-display-m text-text-hi">NO EXERCISES</h1>
            <Button variant="secondary" size="l" onClick={() => onOpenSheet('add')}>
              ADD EXERCISE
            </Button>
          </div>
        ) : (
          <ExerciseTrack
            index={index}
            count={count}
            renderSlide={renderSlide}
            onCommit={(i) => updateDraft((d) => setCurrent(d, i))}
            disabled={editing !== null}
            instantRef={instantRef}
            onBusyChange={setBusy}
          />
        )}
      </div>

      {/* Status row, hold button and strip */}
      <div ref={bottomRef} className="flex shrink-0 flex-col items-center gap-2">
        {saveFailing ? <p className="type-body-s text-danger">Can't save progress on this phone. Don't reload.</p> : null}
        {!emptyWorkout && prefs.showTimes ? (
          <div className="h-12 w-full">
            <RestSlot rest={draft.rest} onAdjust={adjustRest} onSkip={endRest} onEnd={endRest} />
          </div>
        ) : null}
        {!emptyWorkout ? (
          editing !== null ? (
            // Two rows so the buttons fit narrow screens: save on top, cancel + delete below
            <div className="flex w-full min-w-0 flex-col gap-2 py-2">
              <Button variant="secondary" size="m" className="w-full" disabled={cardioTimeMissing} onClick={saveEdit}>
                SAVE CHANGES
              </Button>
              <div className="grid w-full grid-cols-2 gap-2">
                <Button variant="ghost" size="m" className="w-full" onClick={cancelEdit}>
                  CANCEL
                </Button>
                <ArmedButton label="DELETE" armedLabel="TAP AGAIN" size="m" className="w-full" onConfirm={removeSet} />
              </div>
            </div>
          ) : (
            <HoldToLogButton
              ref={holdRef}
              mode={prefs.tapToLog ? 'tap' : 'hold'}
              disabled={busy || setsLeft || cardioTimeMissing}
              label={holdLabel}
              announcement={holdAnnouncement}
              onComplete={onLog}
              helperText={
                cardioTimeMissing
                  ? 'ADD A TIME TO LOG'
                  : exCardio
                  ? ex && ex.sets.length >= 1
                    ? prefs.tapToLog
                      ? 'TAP TO LOG ANOTHER ENTRY'
                      : 'HOLD TO LOG ANOTHER ENTRY'
                    : undefined
                  : ex && ex.sets.length >= ex.targetSets
                    ? prefs.tapToLog
                      ? 'TAP TO LOG AN EXTRA SET'
                      : 'HOLD TO LOG AN EXTRA SET'
                    : undefined
              }
            />
          )
        ) : null}
        {setsLeft ? <p className="type-body-s text-text-low">{workoutFull ? `${MAX_TOTAL_SETS} sets max` : `${MAX_SETS_PER_EXERCISE} sets max`}</p> : null}

        {/* Strip: previous, overview handle, next */}
        <div className="flex h-14 w-full items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={index > 0 ? `Previous exercise: ${draft.exercises[index - 1].name}` : 'Previous exercise'}
            icon={<ChevronLeft />}
            disabled={index <= 0 || editing !== null || emptyWorkout}
            onClick={() => goTo(index - 1)}
          />
          <button
            ref={handleRef}
            type="button"
            aria-label={`All exercises, ${index + 1} of ${count}`}
            onPointerDown={onStripDown}
            onPointerMove={onStripMove}
            onPointerUp={onStripUp}
            onPointerCancel={onStripUp}
            onClick={() => {
              if (!suppressTap.current && editing === null) onOpenSheet('overview')
            }}
            className="pressable flex h-14 min-w-0 flex-1 touch-none flex-col items-center justify-center gap-1 rounded-m"
          >
            <span className="h-[5px] w-9 rounded-full bg-text-low" aria-hidden="true" />
            <span className="type-label max-w-full truncate text-text-mid">
              {emptyWorkout
                ? 'NO EXERCISES'
                : next
                  ? `${index + 1} / ${count} · NEXT: ${next.name.toUpperCase()}`
                  : `${index + 1} / ${count} · LAST EXERCISE`}
            </span>
            <span className="flex gap-1" aria-hidden="true">
              {draft.exercises.map((e, i) => (
                <span
                  key={e.exerciseId}
                  className={`h-1 w-3 rounded-full ${
                    i === index ? 'bg-transparent outline outline-1 outline-primary-text' : e.sets.length >= e.targetSets && e.sets.length > 0 ? 'bg-primary-text' : 'bg-surface-3'
                  }`}
                />
              ))}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={next ? `Next exercise: ${next.name}` : 'Next exercise'}
            icon={<ChevronRight />}
            disabled={!next || editing !== null}
            onClick={() => goTo(index + 1)}
          />
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </main>
  )
}

/** The chips row of one exercise; scrolls to the newest chip instantly. */
function SetChips({
  exercise,
  selected,
  justLogged,
  bests,
  disabled,
  onEdit,
}: {
  exercise: DraftExercise
  selected: number | null
  justLogged: string | null
  bests: Bests | undefined
  disabled: boolean
  onEdit: (index: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [exercise.sets.length])
  // The set that holds this workout's record is gold; edits and deletes recompute it
  const live = bests ? liveRecordSet(bests, exercise.sets, exercise.kind, exercise.allowsAddedWeight, exercise.cardioMetric) : null
  const cardio = cardioContext(exercise)
  return (
    <div ref={ref} data-swipe-ignore className="-mx-1 flex h-10 items-center gap-2 overflow-x-auto px-1">
      {exercise.sets.map((set, i) => (
        <SetChip
          key={`${exercise.exerciseId}-${i}`}
          text={`${i + 1} · ${formatValues(set, exercise.kind, cardio)}${live?.index === i ? ' · PR' : ''}`}
          label={`${cardio ? 'Entry' : 'Set'} ${i + 1}, ${describeValues(set, exercise.kind, cardio)}${live?.index === i ? ', personal record' : ''}. Edit.`}
          record={live?.index === i}
          selected={selected === i}
          disabled={disabled}
          enter={justLogged === `${exercise.exerciseId}|${i}`}
          onClick={() => onEdit(i)}
        />
      ))}
    </div>
  )
}

/** Derived pace / speed line and the typo hint under the cardio inputs (spec 12 §6.2.1, §6.2.4). Not animated. */
function CardioHints({ exercise, values }: { exercise: DraftExercise; values: SetValues }) {
  const metric = exercise.cardioMetric ?? 'time'
  const line = formatIntensity(values.durationSec, values.distanceM, metric)
  const spoken = describeIntensity(values.durationSec, values.distanceM, metric)
  const fast = !!values.durationSec && !!values.distanceM && isImplausiblyFast(exercise.slug, values.durationSec, values.distanceM)
  return (
    <>
      {/* hidden on short screens so the hold button never moves */}
      {line ? (
        <p className="type-label text-center uppercase text-text-mid [@media(max-height:699px)]:hidden">
          <span aria-hidden="true">{line}</span>
          <span className="sr-only">{spoken}</span>
        </p>
      ) : null}
      {fast ? <p className="type-body-s text-center text-text-mid">That's very fast. Check distance and time.</p> : null}
    </>
  )
}
