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

let pending: WorkoutSavedEvent | null = null

/** Called by the summary right before it navigates to Today (online and offline saves alike). */
export function markWorkoutSaved(id: string, week: string): void {
  pending = { id, week, at: Date.now() }
}

/** Reads without consuming, so a double render (StrictMode) sees the same event. */
export const peekWorkoutSaved = (): WorkoutSavedEvent | null => pending

/** Consumes the event once Today has taken it. */
export function clearWorkoutSaved(): void {
  pending = null
}
