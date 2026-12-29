/**
 * Where you are in the story (spec 21 §3.1): slides of one chapter share a colour and a shape. The
 * palettes are in tokens.css ([data-chapter]), the shapes in shapes.ts.
 */
import { editionYearFor } from './engine/editions.ts'

export type Chapter = 'start' | 'strength' | 'cardio' | 'medal' | 'crew'

export const CHAPTER_OF_SLIDE: Record<string, Chapter> = {
  intro: 'start',
  'total-workouts': 'start',
  'training-days': 'start',
  months: 'start',
  weekday: 'start',
  outro: 'start',
  'total-lifted': 'strength',
  'total-reps': 'strength',
  holds: 'strength',
  'favorite-exercise': 'strength',
  'top-exercises': 'strength',
  'muscle-groups': 'strength',
  'heaviest-lift': 'strength',
  'cardio-time': 'cardio',
  'cardio-distance': 'cardio',
  'cardio-longest': 'cardio',
  'cardio-mix': 'cardio',
  'cardio-months': 'cardio',
  records: 'medal',
  streak: 'medal',
  'goal-weeks': 'medal',
  'first-workout': 'medal',
  'crew-all': 'crew',
  'crew-kg': 'crew',
  'crew-cardio': 'crew',
  crew: 'crew',
}

/** Null for an edition without chapters (2026): the player then renders exactly as before. */
export function chapterOf(year: number, slideId: string): Chapter | null {
  if (editionYearFor(year) < 2027) return null
  return CHAPTER_OF_SLIDE[slideId] ?? 'start'
}
