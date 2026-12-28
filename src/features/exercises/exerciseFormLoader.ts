import { lazy } from 'react'

/** The exercise form only shows after a search without an exact match (and in its own sheets), so it loads on demand (spec 13 §14, spec 18 §16). */
export const loadExerciseForm = () => import('./ExerciseForm')

export const LazyExerciseForm = lazy(() => loadExerciseForm().then((m) => ({ default: m.ExerciseForm })))

/** Background prefetch after boot, next to the sheets (FocusFlowPrefetch): the form then works offline-first-open too. */
export const prefetchExerciseForm = (): void => void loadExerciseForm().catch(() => {})
