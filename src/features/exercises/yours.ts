/**
 * Pure helpers of the YOURS box and view in the Exercises sheet (spec 18 §6.2). No React, no
 * storage, no network (unit-tested).
 */
import type { CardioMetric, CatalogExercise, ExerciseKind, MuscleGroup } from './types.ts'

const byName = (a: CatalogExercise, b: CatalogExercise) => a.name.localeCompare(b.name)

/** Own exercises A-Z: a list you made yourself does not reshuffle (spec 18 D2). */
export const ownRows = (rows: readonly CatalogExercise[]): CatalogExercise[] => rows.filter((e) => e.userId !== null).sort(byName)

/** Second line of the YOURS box (spec 18 §6.2.1). */
export function yoursLine(activeCount: number, archivedCount: number): string {
  if (archivedCount > 0) return `${archivedCount} archived`
  return activeCount > 0 ? 'Made by you' : 'Create your own'
}

const KIND_TEXT: Record<Exclude<ExerciseKind, 'cardio'>, string> = { weighted: 'Weights', bodyweight: 'Bodyweight', timed: 'Time' }
const METRIC_TEXT: Record<CardioMetric, string | null> = {
  km_pace: 'km · pace',
  km_speed: 'km · speed',
  m_pace100: 'm · pace',
  m_pace500: 'm · pace',
  time: null,
}

/** "Glutes · Weights · 6 sessions", "Cardio · km · pace · 3 sessions", "... · not done yet"; archived ones end with "archived" (spec 18 S3). */
export function yoursMeta(exercise: CatalogExercise, groups: readonly MuscleGroup[], sessionCount: number, archived: boolean): string {
  const parts: string[] =
    exercise.kind === 'cardio'
      ? ['Cardio', ...[METRIC_TEXT[exercise.cardioMetric ?? 'time']].filter((m): m is string => m !== null)]
      : [groups.find((g) => g.key === exercise.muscleGroup)?.label ?? 'Other', KIND_TEXT[exercise.kind]]
  parts.push(sessionCount > 0 ? `${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'}` : 'not done yet')
  if (archived) parts.push('archived')
  return parts.join(' · ')
}

/** Local edits of the archived list (cache `mova.archivedExercises`, spec 18 §11), kept A-Z. */
export const withArchived = (list: readonly CatalogExercise[], exercise: CatalogExercise): CatalogExercise[] => [...list.filter((e) => e.id !== exercise.id), exercise].sort(byName)
export const withoutExercise = (list: readonly CatalogExercise[], id: string): CatalogExercise[] => list.filter((e) => e.id !== id)
/** Same list with one exercise replaced (a rename); a list without it stays as it is. */
export const withReplaced = (list: readonly CatalogExercise[], exercise: CatalogExercise): CatalogExercise[] => list.map((e) => (e.id === exercise.id ? exercise : e)).sort(byName)
