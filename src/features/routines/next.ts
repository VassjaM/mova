/**
 * Routines and the split (spec 07 §9.4). Pure helpers, no storage.
 */
export interface Routine {
  id: string
  name: string
  /** Position in the split (0..n-1); null = not in the split. */
  rotation: number | null
  exercises: { exerciseId: string; targetSets: number }[]
}

export const MAX_ROUTINES = 20

/** Split routines in rotation order. */
export const splitOf = (routines: readonly Routine[]): Routine[] =>
  routines.filter((r) => r.rotation !== null).sort((a, b) => (a.rotation as number) - (b.rotation as number))

/**
 * The split routine after the last one done (wraps). Nothing done or not in the split: the first one.
 * `lastDoneId` is the newest of the server's last split workout and the queued ones (the caller decides).
 */
export function nextRoutine(split: readonly Routine[], lastDoneId: string | null): Routine | null {
  if (split.length === 0) return null
  const at = lastDoneId ? split.findIndex((r) => r.id === lastDoneId) : -1
  return split[(at + 1) % split.length]
}

/** Chip order of the start sheet: next, the rest of the split after it, then other routines A-Z. */
export function startOrder(routines: readonly Routine[], lastDoneId: string | null): Routine[] {
  const split = splitOf(routines)
  const next = nextRoutine(split, lastDoneId)
  if (!next) return [...routines].sort((a, b) => a.name.localeCompare(b.name))
  const at = split.indexOf(next)
  const rotated = [...split.slice(at), ...split.slice(0, at)]
  const others = routines.filter((r) => r.rotation === null).sort((a, b) => a.name.localeCompare(b.name))
  return [...rotated, ...others]
}

/** Moves one item (split reorder, exercise reorder); out of range returns the same list. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || to < 0 || to >= items.length || from < 0 || from >= items.length) return [...items]
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Top 3 muscle groups by planned sets, "Chest, shoulders, triceps". */
export function topGroups(routine: Routine, groupOf: (exerciseId: string) => string | null, labelOf: (key: string) => string): string {
  const totals = new Map<string, number>()
  for (const e of routine.exercises) {
    const key = groupOf(e.exerciseId)
    if (key) totals.set(key, (totals.get(key) ?? 0) + e.targetSets)
  }
  const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => labelOf(key))
  const text = top.join(', ')
  return text ? text.charAt(0) + text.slice(1).toLowerCase() : ''
}
