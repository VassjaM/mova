import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { whenSplashLeaving } from '../../app/splash'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { MorphLabel } from '../../components/MorphLabel'
import { ProgressRing } from '../../components/ProgressRing'
import { RollingNumber } from '../../components/RollingNumber'
// SplitText must come from lib/gsap: gsap's types declare it globally, but at runtime it only exists once imported
import { gsap, SplitText, useGSAP } from '../../lib/gsap'
import { haptics } from '../../lib/haptics'
import { duration, ease, sequence } from '../../lib/motion'
import { goalCaption, ringNote, shouldCelebrate, shouldResetCelebration, type CelebratedFlag, type GoalChange } from './goal'
import { clearWorkoutSaved, SAVE_EVENT_WINDOW_MS, type WorkoutSavedEvent } from './saveEvent'
import { celebratedStore } from './useWeeklyGoal'

interface Props {
  userId: string
  /** Saved + pending workouts of the current week (the open draft does not count). */
  count: number
  goal: number | null
  /** True once `count` is final (list loaded + outbox); the reset rule never trusts a loading count. */
  countSettled: boolean
  change: GoalChange | null
  thisWeek: string
  /** The one-shot event of a workout that was just saved (summary SAVE or DONE), else null. */
  saveEvent: WorkoutSavedEvent | null
  /** Opens the goal editor. Without it the card is static: nothing to press and no SET GOAL. */
  onOpen?: () => void
  /** Where the last-celebrated flag lives; /dev/ui passes a throwaway one so the real flag stays untouched. */
  flagStore?: { get(userId: string): CelebratedFlag | null; set(userId: string, flag: CelebratedFlag): void; clear(): void }
}

/** Today's goal block (spec 07 §4.1): the "set a goal" card, or the ring with G1-G7. */
export function GoalCard({ userId, count, goal, countSettled, change, thisWeek, saveEvent, onOpen, flagStore = celebratedStore }: Props) {
  const reduced = useReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const noteRef = useRef<HTMLParagraphElement>(null)
  const numberRef = useRef<HTMLSpanElement>(null)
  const hasGoal = goal !== null
  const reached = goal !== null && count >= goal
  // null: G3 has not played; 'played': it ran (gold + GOAL REACHED stay for this visit)
  const [phase, setPhase] = useState<'played' | null>(null)
  const [announce, setAnnounce] = useState('')

  // ---- G3 decision: the exact rule of spec 07 §9.6, evaluated while rendering ----
  // Deciding in an effect painted one gold frame (reached, but not yet "waiting") before the ring
  // went back to chalk; deciding here keeps the ring chalk from the very first paint.
  const celebrateNow =
    phase === null &&
    goal !== null &&
    saveEvent !== null &&
    // The window counts from the save, not from mount
    // The window check must run while rendering (see above); the yes is latched in `locked`, so later renders cannot change it.
    // oxlint-disable-next-line react/purity
    Date.now() - saveEvent.at <= SAVE_EVENT_WINDOW_MS &&
    shouldCelebrate({
      workoutSaved: true,
      workoutWeek: saveEvent.week,
      currentWeek: thisWeek,
      count,
      goal,
      flag: flagStore.get(userId),
    })
  // Once a yes, always a yes: a later count refresh must not take the celebration away mid-wait
  const [locked, setLocked] = useState(false)
  if (celebrateNow && !locked) setLocked(true)
  // 'wait': the ring is still travelling, gold comes after it landed
  const waiting = locked && phase === null
  const gold = reached && !waiting
  const played = phase === 'played'

  // G3 is done: the flag and the one-shot event are written/consumed only now, so a remount of Today
  // before this point (the animation never ran) still celebrates instead of silently losing the moment
  const finish = useCallback(() => {
    setPhase('played')
    setAnnounce('Weekly goal reached')
    if (goal !== null) flagStore.set(userId, { weekStart: thisWeek, target: goal })
    clearWorkoutSaved()
  }, [goal, thisWeek, userId, flagStore])

  // Goal removed, or workouts deleted below the celebrated target: forget this week's celebration (§9.6).
  // Not while a fresh save is being celebrated: its count may still lag behind.
  useEffect(() => {
    if (saveEvent !== null && Date.now() - saveEvent.at <= SAVE_EVENT_WINDOW_MS) return
    if (shouldResetCelebration({ currentWeek: thisWeek, goal, count, countSettled, flag: flagStore.get(userId) })) flagStore.clear()
  }, [thisWeek, goal, count, countSettled, userId, flagStore, saveEvent])

  // ---- G3 timing ----
  useEffect(() => {
    if (!waiting) return
    if (reduced) {
      // finish() writes the flag store and consumes the save event, so it must run in a commit; reduced motion only skips the wait.
      // oxlint-disable-next-line react/set-state-in-effect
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

  // G3 burst: ring pulse + number pop + gold halo + sparks + GOAL REACHED letter by letter
  useGSAP(
    () => {
      const root = rootRef.current
      if (!root || phase !== 'played') return
      const headline = root.querySelector<HTMLElement>('[data-goal-reached]')
      if (reduced) {
        // Reduced: gold is already instant; the words only fade in, nothing moves
        if (headline) gsap.fromTo(headline, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
        return
      }
      const p = sequence.progress
      const tl = gsap.timeline()
      // Ring pulse from the ring's centre, then a soft bouncy settle
      tl.to(ringRef.current, { scale: p.ringPulse, duration: duration.fast, ease: ease.snappy }, 0)
      tl.to(ringRef.current, { scale: 1, duration: duration.slow, ease: ease.bouncy, clearProps: 'transform' }, duration.fast)
      // The number pops a beat after the ring starts
      tl.to(numberRef.current, { scale: p.goalNumberPop, duration: duration.fast, ease: ease.snappy, yoyo: true, repeat: 1, clearProps: 'transform' }, p.goalNumberDelay)
      // One gold light ring radiates out and fades
      tl.fromTo(
        root.querySelector('[data-halo]'),
        { scale: 1, opacity: p.goalBurstOpacity },
        { scale: p.goalBurstScale, opacity: 0, duration: p.goalBurstDuration, ease: ease.snappy },
        0,
      )
      // Sparks fly out radially, evenly spread, and fade
      const sparks = gsap.utils.toArray<HTMLElement>('[data-spark]', root)
      sparks.forEach((spark, i) => {
        const angle = ((i / sparks.length) * 360 + p.goalSparkOffset) * (Math.PI / 180)
        tl.fromTo(
          spark,
          { x: Math.cos(angle) * p.goalSparkFrom, y: Math.sin(angle) * p.goalSparkFrom, opacity: 1, scale: 1 },
          { x: Math.cos(angle) * p.goalSparkTo, y: Math.sin(angle) * p.goalSparkTo, opacity: 0, scale: p.goalSparkEndScale, duration: p.goalSparkDuration, ease: ease.snappy },
          0,
        )
      })
      // GOAL REACHED builds letter by letter and stays (calm, no loop)
      if (headline) {
        const split = SplitText.create(headline, { type: 'chars' })
        tl.fromTo(
          split.chars,
          { opacity: 0, scale: p.goalLetterScale },
          { opacity: 1, scale: 1, duration: duration.base, stagger: p.goalLetterStagger, ease: ease.snappy },
          p.goalLettersDelay,
        )
      }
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
            {onOpen ? (
              <div className="mt-2">
                <Button variant="secondary" size="s" onClick={onOpen}>
                  SET GOAL
                </Button>
              </div>
            ) : null}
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
  const content = (
    <span className="flex items-center gap-5">
      <span className="relative shrink-0">
        <span ref={ringRef} className="block">
          <ProgressRing size="m" value={count / goal} tone={gold ? 'accent' : 'primary'} valueText={valueText}>
            <span ref={numberRef} className="type-display-m tabular flex items-baseline">
              <RollingNumber value={count} />
              <span aria-hidden="true">/</span>
              <RollingNumber value={goal} />
            </span>
          </ProgressRing>
        </span>
        {played && !reduced ? (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span data-halo className="col-start-1 row-start-1 size-full rounded-full border-2 border-accent opacity-0" />
            {Array.from({ length: sequence.progress.goalSparkCount }, (_, i) => (
              <span key={i} data-spark className="col-start-1 row-start-1 size-1.5 rounded-full bg-accent opacity-0" />
            ))}
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        {/* After G3 the label row holds GOAL REACHED in the same cell; the ring sets the card height, so nothing shifts */}
        <span className="grid">
          <span className={`type-label col-start-1 row-start-1 text-text-mid ${played ? 'opacity-0' : ''}`}>THIS WEEK</span>
          {played ? (
            <span data-goal-reached aria-hidden="true" className="type-display-s col-start-1 row-start-1 text-accent">
              GOAL REACHED
            </span>
          ) : null}
        </span>
        <span className="type-body-m text-text-hi">
          <MorphLabel active={!waiting} idle={before} done={after} />
        </span>
        <span className="type-body-s text-text-low">Goal: {goal} a week</span>
        {note ? (
          <span ref={noteRef} className="type-body-s text-text-low">
            {note}
          </span>
        ) : null}
      </span>
    </span>
  )

  return (
    <div ref={rootRef}>
      {/* overflow-hidden: the burst never leaves the card, so it cannot widen the page at 375 px */}
      {onOpen ? (
        <Card pressable onClick={onOpen} aria-label={label} className="relative overflow-hidden">
          {content}
        </Card>
      ) : (
        <Card className="relative overflow-hidden">{content}</Card>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  )
}
