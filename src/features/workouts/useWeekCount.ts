import { ownExtraWorkouts } from './ownPending'
import { recentUploads, useOutbox } from './outbox'
import type { useRecentWorkouts } from './useRecentWorkouts'
import { useToday } from './useToday'
import { weekStartOf } from './week'

/**
 * Workouts of this week: saved + queued + just uploaded, never twice (spec 07 §4.1, spec 08 S1).
 * The one number behind the Today ring, the Crew row and the own blob's mood (spec 16 §5.2).
 * The open draft does not count. Takes the list Today already loads, so nothing is fetched twice.
 */
export function useWeekCount(userId: string, recent: ReturnType<typeof useRecentWorkouts>): number {
  const outbox = useOutbox()
  const thisWeek = weekStartOf(useToday())
  const serverIds = new Set(recent.rows.map((r) => r.id))
  const extras = ownExtraWorkouts({ outbox, uploads: recentUploads(), userId, weekStart: thisWeek, serverIds, serverAt: recent.fetchedAt })
  return recent.rows.filter((r) => r.week_start === thisWeek).length + extras.length
}
