/** Meta line of a YOURS row (spec 18 §6.2). Only the lazy Exercises sheet uses it, so it stays out of the entry. */
import type { CardioMetric, CatalogExercise, ExerciseKind, MuscleGroup } from './types.ts'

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
