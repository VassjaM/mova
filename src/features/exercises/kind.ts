import type { ExerciseKind } from './types.ts'

/** Database `kind` to client kind. Unknown values stay 'weighted'; 'cardio' is mapped explicitly (spec 12 F3). */
export const toKind = (kind: string): ExerciseKind =>
  kind === 'bodyweight' || kind === 'timed' || kind === 'cardio' ? kind : 'weighted'
