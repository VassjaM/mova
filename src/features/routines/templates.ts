/**
 * Split templates (spec 07 §4.7.1, §9.5). Client constants keyed by catalog slugs, no DB rows.
 * Pure: the result is the payload for `save_routines(..., p_replace_split = true)`.
 */
import type { CatalogExercise } from '../exercises/types'

export type TemplateId = 'ppl' | 'upper-lower' | 'full-body'

interface TemplateRoutine {
  name: string
  slugs: string[]
}

export const TEMPLATES: { id: TemplateId; label: string; routines: TemplateRoutine[] }[] = [
  {
    id: 'ppl',
    label: 'PUSH / PULL / LEGS',
    routines: [
      { name: 'Push', slugs: ['bench-press', 'overhead-press', 'incline-dumbbell-press', 'lateral-raise', 'triceps-pushdown'] },
      { name: 'Pull', slugs: ['deadlift', 'pull-up', 'barbell-row', 'face-pull', 'dumbbell-curl'] },
      { name: 'Legs', slugs: ['squat', 'romanian-deadlift', 'leg-press', 'leg-curl', 'standing-calf-raise'] },
    ],
  },
  {
    id: 'upper-lower',
    label: 'UPPER / LOWER',
    routines: [
      { name: 'Upper', slugs: ['bench-press', 'barbell-row', 'overhead-press', 'lat-pulldown', 'dumbbell-curl', 'triceps-pushdown'] },
      { name: 'Lower', slugs: ['squat', 'romanian-deadlift', 'leg-press', 'leg-curl', 'standing-calf-raise', 'plank'] },
    ],
  },
  {
    id: 'full-body',
    label: 'FULL BODY',
    routines: [
      { name: 'Full body A', slugs: ['squat', 'bench-press', 'barbell-row', 'overhead-press', 'plank'] },
      { name: 'Full body B', slugs: ['deadlift', 'incline-dumbbell-press', 'lat-pulldown', 'lunge', 'hanging-leg-raise'] },
    ],
  },
]

export const TEMPLATE_SETS = 3

export interface RoutinePayload {
  id?: string
  name: string
  in_split: boolean
  exercises: { exercise_id: string; target_sets: number }[]
}

/** "Push" -> "Push 2" -> "Push 3" until the name is free (case-insensitive). */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(name.toLowerCase())) return name
  for (let n = 2; ; n++) if (!used.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`
}

/** Routines of a template: slugs to catalog ids (missing skipped, empty routines dropped), unique names. */
export function createFromTemplate(id: TemplateId, catalog: readonly CatalogExercise[], existingNames: readonly string[]): RoutinePayload[] {
  const template = TEMPLATES.find((t) => t.id === id)
  if (!template) return []
  const bySlug = new Map(catalog.filter((e) => e.slug).map((e) => [e.slug as string, e.id]))
  const taken = [...existingNames]
  const result: RoutinePayload[] = []
  for (const routine of template.routines) {
    const exercises = routine.slugs.flatMap((slug) => {
      const exerciseId = bySlug.get(slug)
      return exerciseId ? [{ exercise_id: exerciseId, target_sets: TEMPLATE_SETS }] : []
    })
    if (exercises.length === 0) continue
    const name = uniqueName(routine.name, taken)
    taken.push(name)
    result.push({ name, in_split: true, exercises })
  }
  return result
}
