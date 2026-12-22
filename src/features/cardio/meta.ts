/**
 * Card meta text of a workout with cardio (spec 12 §6.3): strength sets stay strength only,
 * cardio shows minutes and distance instead. Pure, shared by Today, the outbox and the calendar.
 */
import { formatVolume } from '../workouts/summary'
import type { DraftExercise } from '../workouts/draft'
import type { CardioSummary } from '../../lib/database.types'
import { toMetric } from './metric'
import type { CardioMetric } from '../exercises/types'
import { formatDistance, formatTotalTime } from './format'

/** One cardio activity of a workout: entries summed (distance null when no entry had one). */
export interface CardioPart {
  name: string
  metric: CardioMetric
  entries: number
  distanceM: number | null
  durationSec: number
}

/** Cardio activities of a draft in workout order (empty exercises dropped). */
export function cardioPartsOfDraft(exercises: readonly DraftExercise[]): CardioPart[] {
  return exercises
    .filter((e) => e.kind === 'cardio' && e.sets.length > 0)
    .map((e) => {
      const withDistance = e.sets.filter((s) => s.distanceM)
      return {
        name: e.name,
        metric: e.cardioMetric ?? 'time',
        entries: e.sets.length,
        distanceM: withDistance.length > 0 ? withDistance.reduce((n, s) => n + (s.distanceM ?? 0), 0) : null,
        durationSec: e.sets.reduce((n, s) => n + (s.durationSec ?? 0), 0),
      }
    })
}

/** "5.2 km" for running text: no trailing zeros ("5.20" becomes "5.2"). */
export function formatDistanceShort(distanceM: number, metric: CardioMetric): string {
  if (metric === 'm_pace100' || metric === 'm_pace500') return formatDistance(distanceM, metric)
  return `${Number((distanceM / 1000).toFixed(2))} km`
}

/**
 * The cardio part of a card: one activity with a distance reads "Running 5.2 km", anything else
 * "25 min cardio". A cardio-only workout of one activity reads "5.20 km · 28 min" (no activity name,
 * the title already says it).
 */
export function cardioMeta(parts: readonly CardioPart[], cardioOnly: boolean): string {
  if (parts.length === 0) return ''
  const totalSec = parts.reduce((n, p) => n + p.durationSec, 0)
  if (cardioOnly && parts.length === 1) {
    const only = parts[0]
    const distance = only.distanceM ? `${formatDistance(only.distanceM, only.metric)} · ` : ''
    return `${distance}${formatTotalTime(only.durationSec, true)}`
  }
  if (parts.length === 1 && parts[0].distanceM) return `${parts[0].name} ${formatDistanceShort(parts[0].distanceM, parts[0].metric)}`
  return `${formatTotalTime(totalSec, true)} cardio`
}

/** Whole meta: "18 sets · 4250 kg · Running 5.2 km", "5.20 km · 28 min". */
export function workoutMeta(strengthSets: number, volumeKg: number, parts: readonly CardioPart[]): string {
  const strength =
    strengthSets > 0 ? `${strengthSets} ${strengthSets === 1 ? 'set' : 'sets'}${volumeKg > 0 ? ` · ${formatVolume(volumeKg)} kg` : ''}` : ''
  const cardio = cardioMeta(parts, strengthSets === 0)
  return [strength, cardio].filter(Boolean).join(' · ')
}

/** Cardio parts of a saved row (workout_summaries*); older cached rows have no cardio column. */
export function cardioPartsOfRow(cardio: readonly CardioSummary[] | null | undefined): CardioPart[] {
  return (cardio ?? []).map((c) => ({ name: c.name, metric: toMetric(c.metric), entries: c.entries, distanceM: c.distance_m, durationSec: c.duration_sec }))
}
