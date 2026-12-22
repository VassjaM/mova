import { useSyncExternalStore } from 'react'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { recentUploads, useOutbox } from '../workouts/outbox'
import type { useRecentWorkouts } from '../workouts/useRecentWorkouts'
import { useToday } from '../workouts/useToday'
import { useWeekCount } from '../workouts/useWeekCount'
import { weekStartOf } from '../workouts/week'
import { ownMood, type Mood } from './mood'

// Session memory (spec 16 §5.2): a tap woke a sleepy blob. Gone on reload, so the honest data face returns.
let awake = false
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The sleepy blob was tapped: it stays idle for the rest of this app session. */
export function wakeBlob(): void {
  if (awake) return
  awake = true
  listeners.forEach((l) => l())
}

/**
 * The mood of your own blob (Today, Me): gathers the inputs of spec 16 §5.2 and runs `ownMood`.
 * Takes the recent list the screen already loads, so nothing is fetched twice.
 */
export function useOwnMood(userId: string, recent: ReturnType<typeof useRecentWorkouts>): Mood {
  const today = useToday()
  const count = useWeekCount(userId, recent)
  const goal = useWeeklyGoal(userId).goalOf(weekStartOf(today))
  const outbox = useOutbox()
  const wokenUp = useSyncExternalStore(subscribe, () => awake, () => awake)

  // Newest workout date: saved rows, queued items and uploads the list has not caught up with yet
  const dates = [
    ...recent.rows.map((r) => r.workout_date),
    ...outbox.filter((i) => i.userId === userId && i.status === 'pending').map((i) => i.payload.workout_date),
    ...recentUploads().filter((u) => u.userId === userId).map((u) => u.date),
  ]
  const lastDate = dates.length > 0 ? dates.reduce((a, b) => (a > b ? a : b)) : null

  return ownMood({ ready: recent.status === 'ready', goal, count, lastDate, today, awake: wokenUp })
}
