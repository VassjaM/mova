import { lazy } from 'react'

/** The create form only shows after a search without an exact match, so it loads on demand (spec 13 §14). */
export const loadCreateForm = () => import('./CreateExerciseForm')

export const LazyCreateExerciseForm = lazy(() => loadCreateForm().then((m) => ({ default: m.CreateExerciseForm })))

/** Background prefetch after boot, next to the sheets (FocusFlowPrefetch): the form then works offline-first-open too. */
export const prefetchCreateForm = (): void => void loadCreateForm().catch(() => {})
