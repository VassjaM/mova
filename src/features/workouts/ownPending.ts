/**
 * Your own workouts that the server's numbers may not contain yet (spec 08 S1): still in the outbox,
 * or uploaded a moment ago. Today's ring and the Crew row both use this one rule, so they always agree.
 */
import type { OutboxItem, UploadedWorkout } from './outbox'

export interface ExtraWorkout {
  id: string
  date: string
}

interface Input {
  outbox: readonly OutboxItem[]
  uploads: readonly UploadedWorkout[]
  userId: string
  weekStart: string
  /** Workout ids the server's list already contains. */
  serverIds: ReadonlySet<string>
  /** When the server numbers were fetched: uploads up to then are already inside them. */
  serverAt?: number
}

export function ownExtraWorkouts({ outbox, uploads, userId, weekStart, serverIds, serverAt }: Input): ExtraWorkout[] {
  const known = new Set(serverIds)
  for (const u of uploads) if (serverAt !== undefined && u.at <= serverAt) known.add(u.id)
  const extras: ExtraWorkout[] = []
  // A queued item the server already has (lost response, retry pending) must not count twice
  for (const i of outbox) {
    if (i.userId === userId && i.status === 'pending' && i.weekStart === weekStart && !known.has(i.payload.id)) {
      extras.push({ id: i.payload.id, date: i.payload.workout_date })
    }
  }
  // Uploaded after the last server numbers: the outbox item is gone but the numbers lag one round trip
  for (const u of uploads) {
    if (u.userId === userId && u.weekStart === weekStart && !known.has(u.id) && !extras.some((e) => e.id === u.id)) {
      extras.push({ id: u.id, date: u.date })
    }
  }
  return extras
}
