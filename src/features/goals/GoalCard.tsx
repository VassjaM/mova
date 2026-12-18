import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { whenSplashLeaving } from '../../app/splash'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { MorphLabel } from '../../components/MorphLabel'
import { ProgressRing } from '../../components/ProgressRing'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, useGSAP } from '../../lib/gsap'
import { haptics } from '../../lib/haptics'
import { duration, ease, sequence } from '../../lib/motion'
import { goalCaption, ringNote, shouldCelebrate, type CelebratedFlag, type GoalChange } from './goal'
import { clearWorkoutSaved, SAVE_EVENT_WINDOW_MS, type WorkoutSavedEvent } from './saveEvent'
import { celebratedStore } from './useWeeklyGoal'

interface Props {
  userId: string
  /** Saved + pending workouts of the current week (the open draft does not count). */
  count: number
  goal: number | null
  change: GoalChange | null
  thisWeek: string
  /** The one-shot event of a workout that was just saved (summary SAVE or DONE), else null. */
  saveEvent: WorkoutSavedEvent | null
  onOpen: () => void
  /** Where the last-celebrated flag lives; /dev/ui passes a throwaway one so the real flag stays untouched. */
  flagStore?: { get(userId: string): CelebratedFlag | null; set(userId: string, flag: CelebratedFlag): void }
}

/** Today's goal block (spec 07 §4.1): the "set a goal" card, or the ring with G1-G7. */
export function GoalCard({ userId, count, goal, change, thisWeek, saveEvent, onOpen, flagStore = celebratedStore }: Props) {
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const noteRef = useRef<HTMLParagraphElement>(null)
  const hasGoal = goal !== null
  const reached = goal !== null && count >= goal
  // 'wait': the ring is still travelling, gold comes after it landed. 'played': G3 ran.
  const [phase, setPhase] = useState<'wait' | 'played' | null>(null)
  const [announce, setAnnounce] = useState('')
  const gold = reached && phase !== 'wait'

  // G3 is done: the flag and the one-shot event are written/consumed only now, so a remount of Today
  // before this point (the animation never ran) still celebrates instead of silently losing the moment
  const finish = useCallback(() => {
    setPhase('played')
    setAnnounce('Weekly goal reached')
    if (goal !== null) flagStore.set(userId, { weekStart: thisWeek, target: goal })
    clearWorkoutSaved()
  }, [goal, thisWeek, userId, flagStore])

  // ---- G3 decision: the exact rule of spec 07 §9.6, made once ----
  const decided = useRef(false)
  useEffect(() => {
    if (!saveEvent || decided.current || goal === null) return
    // The window counts from the save, not from mount
    if (Date.now() - saveEvent.at > SAVE_EVENT_WINDOW_MS) return
    const flag = flagStore.get(userId)
    if (!shouldCelebrate({ workoutSaved: true, workoutWeek: saveEvent.week, currentWeek: thisWeek, count, goal, flag: flag ? { weekStart: flag.weekStart, target: flag.target } : null })) return
    decided.current = true
    if (reduced) finish()
    else setPhase('wait')
  }, [count, goal, saveEvent, thisWeek, userId, reduced, flagStore, finish])

  // ---- G3 timing: separate from the decision, so an unrelated count change cannot clear the timer ----
  const waiting = phase === 'wait'
  useEffect(() => {
    if (!waiting) return
    if (reduced) {
      finish()
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    let cancelled = false
    // G3 starts only after the ring arc has fully landed (G1 draw on mount)
    void whenSplashLeaving().then(() => {
      if (cancelled) return
      timer = setTimeout(() => {
        finish()
        haptics.success()
      }, (duration.emphasis + sequence.ring.mountDelay) * 1000)
    })
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [waiting, reduced, finish])

  // G3 pulse, scaling from the ring's centre
  useGSAP(
    () => {
      const ring = ringRef.current
      if (!ring || phase !== 'played' || reduced) return
      gsap
        .timeline()
        .to(ring, { scale: sequence.progress.ringPulse, duration: duration.fast, ease: ease.snappy })
        .to(ring, { scale: 1, duration: duration.base - duration.fast, ease: ease.bouncy, clearProps: 'transform' })
    },
    { dependencies: [phase, reduced], scope: rootRef },
  )

  // G5: the card <-> ring switch crossfades; the first render stays still
  const firstRender = useRef(true)
  useGSAP(
    () => {
      const root = rootRef.current
      if (firstRender.current) {
        firstRender.current = false
        return
      }
      if (root) gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'opacity' })
    },
    { dependencies: [hasGoal], scope: rootRef, revertOnUpdate: false },
  )

  // G7: the goal note fades in when it appears or changes
  const note = ringNote(change)
  const previousNote = useRef(note)
  useGSAP(
    () => {
      if (previousNote.current === note) return
      previousNote.current = note
      if (noteRef.current) gsap.fromTo(noteRef.current, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [note], revertOnUpdate: false },
  )

  const weekWord = `${count} ${count === 1 ? 'workout' : 'workouts'} this week`

  if (goal === null) {
    return (
      <div ref={rootRef}>
        <Card>
          <div className="flex flex-col gap-1">
            <p className="type-label text-text-mid">WEEKLY GOAL</p>
            <p className="type-title-s text-text-hi">How many workouts a week?</p>
            <p className="type-body-s text-text-low">{count === 0 ? 'No workouts yet this week' : weekWord}</p>
            {note ? (
              <p ref={noteRef} className="type-body-s text-text-low">
                {note}
              </p>
            ) : null}
            <div className="mt-2">
              <Button variant="secondary" size="s" onClick={onOpen}>
                SET GOAL
              </Button>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  const after = goalCaption(count, goal)
  // While G3 waits, the caption still says what it said before the save
  const before = goalCaption(Math.max(count - 1, 0), goal)
  const label = `Weekly goal: ${count} of ${goal} workouts this week. Change goal${change ? `. ${ringNote(change)?.replace(' · ', ', ')}` : ''}`
  const valueText = count > goal ? `${count} workouts this week, goal ${goal} reached` : `${count} of ${goal} workouts this week`

  return (
    <div ref={rootRef}>
      <Card pressable onClick={onOpen} aria-label={label} className="relative">
        <span className="flex items-center gap-5">
          <span ref={ringRef} className="shrink-0">
            <ProgressRing size="m" value={count / goal} tone={gold ? 'accent' : 'primary'} valueText={valueText}>
              <span className="type-display-m tabular flex items-baseline">
                <RollingNumber value={count} />
                <span aria-hidden="true">/</span>
                <RollingNumber value={goal} />
              </span>
            </ProgressRing>
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="type-label text-text-mid">THIS WEEK</span>
            <span className="type-body-m text-text-hi">
              <MorphLabel active={phase !== 'wait'} idle={before} done={after} />
            </span>
            <span className="type-body-s text-text-low">Goal: {goal} a week</span>
            {note ? (
              <span ref={noteRef} className="type-body-s text-text-low">
                {note}
              </span>
            ) : null}
          </span>
        </span>
      </Card>
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  )
}
