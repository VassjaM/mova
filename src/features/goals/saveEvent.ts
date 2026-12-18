/**
 * One-shot "a workout was just saved" event for the goal celebration (spec 07 §9.6 point 1).
 * It lives in module memory on purpose: router state survives a reload, memory does not, so a
 * reload or a goal edit can never replay G3.
 */
export interface WorkoutSavedEvent {
  id: string
  /** Monday of the saved workout's week. */
  week: string
  /** When the save finished; the celebration window counts from here. */
  at: number
}

/** How long a save event stays valid: a later count change is not "the saved workout" (spec 07 §9.6). */
export const SAVE_EVENT_WINDOW_MS = 5000

let pending: WorkoutSavedEvent | null = null

/** Called by the summary right before it navigates to Today (online and offline saves alike). */
export function markWorkoutSaved(id: string, week: string): void {
  pending = { id, week, at: Date.now() }
}

/**
 * Reads without consuming, so a double render or a remount of Today still sees the same event.
 * The goal ring consumes it once G3 has played; otherwise it expires after the window.
 */
export function peekWorkoutSaved(): WorkoutSavedEvent | null {
  if (pending && Date.now() - pending.at > SAVE_EVENT_WINDOW_MS) pending = null
  return pending
}

/** Consumes the event (the goal ring calls this once G3 has played). */
export function clearWorkoutSaved(): void {
  pending = null
}
