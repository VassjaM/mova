import type { CardioMetric, ExerciseKind, MuscleGroup } from './types'

export interface FormOption<T extends string> {
  value: T
  label: string
  /** Second line of a TYPE / DISTANCE tile; muscle tiles have none. */
  hint?: string
  /** Spoken name when the visible label alone is not enough. */
  ariaLabel?: string
}

/** TYPE tiles (spec 18 §6.4.1). */
export const KIND_OPTIONS: readonly FormOption<ExerciseKind>[] = [
  { value: 'weighted', label: 'WEIGHTS', hint: 'kg × reps' },
  { value: 'bodyweight', label: 'BODYWEIGHT', hint: 'reps, + kg optional' },
  { value: 'timed', label: 'TIME', hint: 'hold, e.g. plank' },
  { value: 'cardio', label: 'CARDIO', hint: 'time, distance opt.' },
]

/** What an own cardio activity logs besides time (spec 12 §3); NONE is time only. */
export const DISTANCE_OPTIONS: readonly FormOption<CardioMetric>[] = [
  { value: 'km_pace', label: 'KM · PACE', hint: 'running, cycling' },
  { value: 'km_speed', label: 'KM · SPEED', hint: 'shown in km/h' },
  { value: 'm_pace100', label: 'METRES', hint: 'swim, row' },
  { value: 'time', label: 'NONE', hint: 'time only' },
]

/** Value of the NONE muscle tile: no group, listed under "Other". */
export const NO_GROUP = 'none'

/** Muscle tiles: the strength groups in sort order (cardio is never offered), then NONE. */
export function muscleOptions(groups: readonly MuscleGroup[]): FormOption<string>[] {
  const own = groups
    .filter((g) => g.key !== 'cardio')
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({ value: g.key, label: g.label.toUpperCase() }))
  return [...own, { value: NO_GROUP, label: 'NONE', ariaLabel: 'None, listed under Other' }]
}

/** Roving-tabindex arrow keys: next / previous wrap around, Home / End jump. Returns null for other keys. */
export function nextIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
