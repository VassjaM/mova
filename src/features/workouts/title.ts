/** Auto title of a workout (spec 06 §9.1): "Chest & triceps", "Legs", or exercise names as a fallback. */
import type { MuscleGroup } from '../exercises/types'

function labelOf(key: string, groups: MuscleGroup[]): string {
  // An unknown key (a group added after the cache was written) falls back to the key itself
  return groups.find((g) => g.key === key)?.label ?? key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
}

/**
 * @param groupKeys muscle group keys, most sets first
 * @param exerciseNames exercise names in workout order (used only when there are no groups)
 */
export function autoTitle(groupKeys: readonly string[], exerciseNames: readonly string[], groups: MuscleGroup[], cardioOnly = false): string {
  const keys = groupKeys.slice(0, 2)
  if (keys.length > 0) {
    const [first, second] = keys.map((k) => labelOf(k, groups))
    return second ? `${first} & ${second.toLowerCase()}` : first
  }
  const names = exerciseNames.slice(0, 2).join(', ')
  const more = exerciseNames.length - 2
  // Cardio only (spec 12 §11.4): "Running", "Running & cycling", "Running, cycling +1"
  if (cardioOnly && exerciseNames.length > 0) {
    const [first, second, third] = exerciseNames
    if (!second) return first
    return third ? `${first}, ${second.toLowerCase()} +${exerciseNames.length - 2}` : `${first} & ${second.toLowerCase()}`
  }
  return names ? (more > 0 ? `${names} +${more}` : names) : 'Workout'
}

/** Groups of a draft by number of logged sets, most first (ties keep catalog order). */
export function groupKeysBySets(
  exercises: readonly { muscleGroup: string | null; sets: readonly unknown[] }[],
  groups: MuscleGroup[],
): string[] {
  const counts = new Map<string, number>()
  for (const e of exercises) {
    if (e.muscleGroup && e.sets.length > 0) counts.set(e.muscleGroup, (counts.get(e.muscleGroup) ?? 0) + e.sets.length)
  }
  const order = (key: string) => groups.find((g) => g.key === key)?.sortOrder ?? Number.MAX_SAFE_INTEGER
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || order(a) - order(b))
}

/** The title a workout is saved and listed under: the trimmed own title, else the auto title. */
export function draftTitle(
  draft: { title: string; exercises: readonly { name: string; kind?: string; muscleGroup: string | null; sets: readonly unknown[] }[] },
  groups: MuscleGroup[],
): string {
  const own = draft.title.trim()
  if (own) return own
  const filled = draft.exercises.filter((e) => e.sets.length > 0)
  // Cardio exercises are not muscle groups: a mixed workout is titled as if they were not there
  const strength = filled.filter((e) => e.kind !== 'cardio')
  if (strength.length === 0 && filled.length > 0) return autoTitle([], filled.map((e) => e.name), groups, true)
  return autoTitle(groupKeysBySets(strength, groups), strength.map((e) => e.name), groups)
}
