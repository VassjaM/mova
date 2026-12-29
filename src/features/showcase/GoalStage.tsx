import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import type { CelebratedFlag } from '../goals/goal'
import { GoalCard } from '../goals/GoalCard'
import type { WorkoutSavedEvent } from '../goals/saveEvent'
import { useToday } from '../workouts/useToday'
import { weekStartOf } from '../workouts/week'
import { GOAL_STAGE } from './data'
import { useStageReset } from './useStageReset'

/** The flag GoalCard writes after the celebration, kept in memory so the real one is never touched. */
function createFlagStore() {
  let flag: CelebratedFlag | null = null
  return {
    get: () => flag,
    set: (_userId: string, next: CelebratedFlag) => {
      flag = next
    },
    clear: () => {
      flag = null
    },
  }
}

const createRun = (id: number) => ({ id, flagStore: createFlagStore() })

/** M3: the Today goal ring, one made-up workout short of the goal. Saving one plays the celebration once. */
export function GoalStage() {
  const week = weekStartOf(useToday())
  // The card latches "played", so RESET needs a new card and a new flag store
  const [run, setRun] = useState(() => createRun(0))
  // A local event: markWorkoutSaved is shared with Today and must never be called from here
  const [saveEvent, setSaveEvent] = useState<WorkoutSavedEvent | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const reset = useStageReset(bodyRef, () => {
    setSaveEvent(null)
    setRun((r) => createRun(r.id + 1))
  })
  const saved = saveEvent !== null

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
      <Button variant="secondary" size="m" onClick={saved ? reset : () => setSaveEvent({ id: 'showcase', week, at: Date.now() })}>
        {saved ? 'RESET' : 'SAVE A WORKOUT'}
      </Button>
    </div>
  )
}
