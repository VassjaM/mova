import { formatNumber } from '../../lib/format'
import { formatDistance, formatEntryTime } from '../cardio/format'
import type { CatalogExercise } from '../exercises/types'
import type { Bests } from './records'

const sessionsText = (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`

/** "14 sessions · best 102.5 × 3" by kind (spec 07 §4.3); shared by Me and the Exercises sheet. */
export function exerciseMeta(exercise: CatalogExercise, bests: Bests | undefined): string {
  if (!bests || bests.sessionCount === 0) return 'Not done yet'
  const parts = [sessionsText(bests.sessionCount)]
  if (exercise.kind === 'weighted' && bests.weightKg !== null) parts.push(`best ${formatNumber(bests.weightKg)} × ${bests.weightReps ?? 0}`)
  else if (exercise.kind === 'timed' && bests.durationSec !== null) parts.push(`best ${formatEntryTime(bests.durationSec)}`)
  else if (exercise.kind === 'cardio') {
    const metric = exercise.cardioMetric ?? 'time'
    if (metric !== 'time' && bests.distanceM) parts.push(`longest ${formatDistance(bests.distanceM, metric)}`)
    else if (bests.durationSec !== null) parts.push(`longest ${formatEntryTime(bests.durationSec)}`)
  } else if (exercise.kind === 'bodyweight') {
    if (bests.addedKg !== null && bests.addedKg > 0) parts.push(`best +${formatNumber(bests.addedKg)} kg × ${bests.addedReps ?? 0}`)
    else if (bests.reps !== null) parts.push(`best ${bests.reps} reps`)
  }
  return parts.join(' · ')
}
