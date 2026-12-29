import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { gsap, useGSAP } from '../../lib/gsap'
import { sequence } from '../../lib/motion'
import type { CelebratedFlag } from '../goals/goal'
import { GoalCard } from '../goals/GoalCard'
import type { WorkoutSavedEvent } from '../goals/saveEvent'
import { useToday } from '../workouts/useToday'
import { weekStartOf } from '../workouts/week'
import { GOAL_STAGE } from './data'
import { useStageReset } from './useStageReset'

/** The flag GoalCard writes after the celebration, kept in memory so the real one is never touched. */
function createFlagStore(onCelebrate: () => void) {
  let flag: CelebratedFlag | null = null
  return {
    get: () => flag,
    set: (_userId: string, next: CelebratedFlag) => {
      flag = next
      onCelebrate()
    },
    clear: () => {
      flag = null
    },
  }
}

/** M3: the Today goal ring, one made-up workout short of the goal. Saving one plays the celebration once. */
export function GoalStage() {
  const week = weekStartOf(useToday())
  // The card latches "played", so RESET needs a new card and a new flag store
  // A local event: markWorkoutSaved is shared with Today and must never be called from here.
  // One shared touch remains: after celebrating, the card calls clearWorkoutSaved(), which can only drop a
  // member's own saved-workout event within its 5 s life; not worth changing the shared card for.
  const [saveEvent, setSaveEvent] = useState<WorkoutSavedEvent | null>(null)
  // RESET waits for the celebration, so a double tap cannot skip it
  const [celebrated, setCelebrated] = useState(false)
  const { contextSafe } = useGSAP()
  // A GSAP delay, so slow motion stretches the wait together with the burst. The card calls this when the burst starts
  const onCelebrate = contextSafe(() => void gsap.delayedCall(sequence.progress.goalBurstDuration, () => setCelebrated(true)))
  const createRun = (id: number) => ({ id, flagStore: createFlagStore(onCelebrate) })
  const [run, setRun] = useState(() => createRun(0))
  const bodyRef = useRef<HTMLDivElement>(null)
  const reset = useStageReset(bodyRef, () => {
    setSaveEvent(null)
    setCelebrated(false)
    setRun((r) => createRun(r.id + 1))
  })
  const saved = saveEvent !== null
  const save = () => setSaveEvent({ id: 'showcase', week, at: Date.now() })
  // While the celebration plays, the button keeps its label and its focus but does nothing
  const press = celebrated ? reset : saved ? undefined : save

  return (
    <div className="flex flex-col gap-3">
      {/* The card has the stage's own colour: pulled out by its padding, so the contents line up */}
      <div ref={bodyRef} className="-mx-[var(--card-pad)]">
        <GoalCard
          key={run.id}
          userId="showcase"
          count={GOAL_STAGE.count + (saved ? 1 : 0)}
          goal={GOAL_STAGE.goal}
          countSettled
          change={null}
          thisWeek={week}
          saveEvent={saveEvent}
          flagStore={run.flagStore}
        />
      </div>
      <Button variant="secondary" size="m" aria-disabled={saved && !celebrated} onClick={press}>
        {celebrated ? 'RESET' : 'SAVE A WORKOUT'}
      </Button>
    </div>
  )
}
