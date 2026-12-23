import { useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { Draggable } from 'gsap/Draggable'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { bodyWeightAt, useBodyWeightLog } from '../profile/bodyWeight'
import { useToday } from './useToday'
import { MAX_SETS_PER_EXERCISE, moveExercise, removeExercise, setTargetSets, totalSets, updateDraft, type WorkoutDraft } from './draft'
import { cardioContext, formatLastTime } from './suggest'
import { formatVolume, hasCardio, strengthSetCount, workoutVolume } from './summary'

// Only the overview needs Draggable: registered here, not in lib/gsap (spec 10 §3.3)
gsap.registerPlugin(Draggable)

interface Props {
  draft: WorkoutDraft
  userId: string
  /** Jump to an exercise: the sheet closes and the screen behind changes instantly. */
  onJump: (index: number) => void
  onAdd: () => void
  onFinish: () => void
  onDiscard: () => void
  /** "24:13 · " in front of the header when the clock is visible (times on). */
  clock?: ReactNode
}

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>
)
const ICON = {
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
}

/** Overview of the whole workout (spec 06 §4.5): jump, reorder, add, remove, planned sets, finish, discard. */
export function OverviewSheet({ draft, userId, onJump, onAdd, onFinish, onDiscard, clock }: Props) {
  const reduced = useReducedMotion()
  // Volume uses the body weight in effect at the workout's date (spec 07 §9.7)
  const log = useBodyWeightLog(userId, { refresh: false })
  const today = useToday()
  const bodyWeight = bodyWeightAt(log.entries, draft.workoutDate ?? today)
  const [editMode, setEditMode] = useState(false)
  const [moved, setMoved] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  const flipState = useRef<Flip.FlipState | null>(null)

  // a cardio entry is not a set (spec 12 Q8)
  const sets = strengthSetCount(draft)
  const cardioOnly = hasCardio(draft) && sets === 0
  const volume = workoutVolume(draft, bodyWeight)

  // F16: capture the rows before a state change, play the Flip after it
  const withFlip = (change: () => void) => {
    const rows = listRef.current?.querySelectorAll('[data-row]')
    if (rows && !reduced) flipState.current = Flip.getState(rows)
    change()
  }
  useGSAP(
    () => {
      const state = flipState.current
      flipState.current = null
      if (!state) return
      Flip.from(state, { duration: duration.base, ease: ease.soft, targets: listRef.current?.querySelectorAll('[data-row]') })
    },
    { dependencies: [draft.exercises.map((e) => e.exerciseId).join()], revertOnUpdate: false },
  )

  const move = (from: number, to: number) => {
    withFlip(() => updateDraft((d) => moveExercise(d, from, to)))
    if (to >= 0 && to < draft.exercises.length) setMoved(`${draft.exercises[from].name} moved to position ${to + 1}`)
  }

  // Drag to reorder with the grip handle (the ↑ / ↓ buttons are the alternative)
  useGSAP(
    () => {
      const list = listRef.current
      if (!list || !editMode) return
      const rows = [...list.querySelectorAll<HTMLElement>('[data-row]')]
      rows.forEach((row, from) => {
        const grip = row.querySelector<HTMLElement>('[data-grip]')
        if (!grip) return
        let slots: { top: number; height: number }[] = []
        let target = from
        Draggable.create(row, {
          type: 'y',
          trigger: grip,
          bounds: list,
          autoScroll: 1,
          onPress() {
            slots = rows.map((r) => ({ top: r.offsetTop, height: r.offsetHeight }))
            target = from
            // F15: the dragged row lifts a little (no scale with reduced motion)
            gsap.to(row, { scale: reduced ? 1 : sequence.focus.rowLift, backgroundColor: 'var(--surface-3)', duration: duration.press, ease: ease.snappy })
            gsap.set(row, { zIndex: 1 })
          },
          onDrag() {
            // Compare the dragged row's leading edge (not its center) with each neighbour's middle:
            // the center can never pass the last row's middle inside the list bounds, so the
            // last slot was unreachable (e.g. two exercises could not swap).
            const top = slots[from].top + this.y
            const bottom = top + slots[from].height
            let next = from
            slots.forEach((slot, i) => {
              if (i === from) return
              const mid = slot.top + slot.height / 2
              if (i < from && top < mid) next = Math.min(next, i)
              if (i > from && bottom > mid) next = Math.max(next, i)
            })
            if (next === target) return
            target = next
            rows.forEach((other, i) => {
              if (i === from) return
              const shift = i >= target && i < from ? slots[from].height : i <= target && i > from ? -slots[from].height : 0
              gsap.to(other, { y: shift, duration: reduced ? 0 : duration.base, ease: ease.soft })
            })
          },
          onRelease() {
            gsap.to(row, { scale: 1, backgroundColor: 'transparent', duration: duration.fast, ease: ease.snappy })
            // Settle into the slot, then commit the order and clear every transform
            const slotY = target === from ? 0 : slots[target].top - slots[from].top + (target > from ? slots[target].height - slots[from].height : 0)
            gsap.to(row, {
              y: slotY,
              duration: reduced ? 0 : duration.fast,
              ease: ease.snappy,
              onComplete: () => {
                gsap.set(rows, { clearProps: 'transform,zIndex,backgroundColor' })
                if (target !== from) {
                  updateDraft((d) => moveExercise(d, from, target))
                  setMoved(`${draft.exercises[from].name} moved to position ${target + 1}`)
                }
              },
            })
          },
        })
      })
    },
    { dependencies: [editMode, draft.exercises.map((e) => e.exerciseId).join(), reduced], scope: listRef, revertOnUpdate: true },
  )

  // revertOnUpdate (above) kills the previous Draggables on every reorder, so no stale closure survives
  return (
    <div className="flex min-w-0 flex-col gap-4 pb-2">
      <p className="type-body-m text-text-mid">
        {clock}
        {cardioOnly ? `${totalSets(draft)} ${totalSets(draft) === 1 ? 'entry' : 'entries'}` : `${sets} ${sets === 1 ? 'set' : 'sets'}`}
        {volume > 0 ? ` · ${formatVolume(volume)} kg` : ''}
      </p>

      <div className="flex items-center justify-between">
        <h3 className="type-label text-text-mid">EXERCISES</h3>
        <Button variant="ghost" size="s" aria-pressed={editMode} onClick={() => setEditMode((v) => !v)}>
          {editMode ? 'DONE' : 'EDIT'}
        </Button>
      </div>

      <ul ref={listRef} className="flex flex-col">
        {draft.exercises.map((e, i) => {
          const current = i === draft.current
          const done = e.sets.length >= e.targetSets
          const lastSet = e.sets[e.sets.length - 1]
          const cardio = cardioContext(e)
          const meta =
            e.sets.length === 0
              ? 'Not started'
              : cardio
                ? formatLastTime(lastSet, e.kind, cardio)
                : `${e.sets.length} of ${e.targetSets} sets${lastSet ? ` · ${formatLastTime(lastSet, e.kind)}` : ''}`
          return (
            <li key={e.exerciseId} data-row className="min-w-0 rounded-m border-b border-line">
              <div className="flex min-h-16 items-center gap-2">
                {editMode ? (
                  <span
                    data-grip
                    data-sheet-drag-ignore
                    aria-hidden="true"
                    className="grid size-12 shrink-0 cursor-grab touch-none place-items-center text-text-low"
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                      <path d={ICON.grip} />
                    </svg>
                  </span>
                ) : null}
                <button
                  type="button"
                  disabled={editMode}
                  onClick={() => onJump(i)}
                  className="pressable row-hover flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-m text-left"
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                      done ? 'border-primary-text bg-primary-text text-primary-ink' : current ? 'border-primary-text' : 'border-surface-3'
                    }`}
                  >
                    {done ? (
                      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 8.5l3.2 3L13 4.5" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="type-title-s truncate text-text-hi">{e.name}</span>
                    <span className="type-body-s text-text-low">{meta}</span>
                  </span>
                </button>
                {editMode ? (
                  <>
                    <Button variant="ghost" size="icon" aria-label={`Move ${e.name} up`} icon={<Icon path={ICON.up} />} disabled={i === 0} onClick={() => move(i, i - 1)} />
                    <Button variant="ghost" size="icon" aria-label={`Move ${e.name} down`} icon={<Icon path={ICON.down} />} disabled={i === draft.exercises.length - 1} onClick={() => move(i, i + 1)} />
                  </>
                ) : null}
              </div>
              {editMode ? (
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pb-3">
                  {/* planned sets do not exist for cardio (spec 12 §6.2.1) */}
                  {cardio ? <span /> : (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="s"
                      aria-label={`Fewer planned sets for ${e.name}`}
                      disabled={e.targetSets <= Math.max(e.sets.length, 1)}
                      onClick={() => updateDraft((d) => setTargetSets(d, i, e.targetSets - 1))}
                    >
                      −
                    </Button>
                    <span className="type-label tabular w-16 text-center text-text-hi">{e.targetSets} SETS</span>
                    <Button
                      variant="secondary"
                      size="s"
                      aria-label={`More planned sets for ${e.name}`}
                      disabled={e.targetSets >= MAX_SETS_PER_EXERCISE}
                      onClick={() => updateDraft((d) => setTargetSets(d, i, e.targetSets + 1))}
                    >
                      +
                    </Button>
                  </div>
                  )}
                  {e.sets.length > 0 ? (
                    <ArmedButton
                      label="REMOVE"
                      armedLabel="TAP AGAIN"
                      onConfirm={() => withFlip(() => updateDraft((d) => removeExercise(d, i)))}
                    />
                  ) : (
                    <Button variant="ghost" size="icon" aria-label={`Remove ${e.name}`} icon={<Icon path={ICON.close} />} onClick={() => withFlip(() => updateDraft((d) => removeExercise(d, i)))} />
                  )}
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
      <span className="sr-only" role="status" aria-live="polite">
        {moved}
      </span>

      <Button variant="secondary" size="m" onClick={onAdd}>
        + ADD EXERCISE
      </Button>

      <Button variant="primary" size="l" className="w-full" onClick={onFinish}>
        FINISH WORKOUT
      </Button>

      <div className="border-t border-line pt-4">
        <ArmedButton label="DISCARD WORKOUT" armedLabel="TAP AGAIN TO DISCARD" onConfirm={onDiscard} />
      </div>
    </div>
  )
}
