import { useEffect } from 'react'
import { useAuth } from '../features/auth/useAuth'
import { prefetchExerciseForm } from '../features/exercises/exerciseFormLoader'
import { prefetchSheets } from './sheets'
import { whenSplashLeaving } from './splash'

// Safari has no reliable requestIdleCallback: wait a fixed moment after the splash instead
const PREFETCH_DELAY_MS = 1500

/**
 * Signed in and online: load the focus flow and sheet chunks shortly after boot. Imported modules stay in memory,
 * so a workout started later, offline or after a deploy, never needs the network for code (spec 10 §3.3 step 5, P4).
 * Offline at that moment: try again as soon as the connection is back.
 */
export function FocusFlowPrefetch() {
  const { state } = useAuth()
  const signedIn = state.status === 'signedIn'

  useEffect(() => {
    if (!signedIn) return
    let timer: number | undefined
    let cancelled = false
    const run = () => {
      // A failed prefetch is harmless: the route shows its own TRY AGAIN state when it is really needed
      void import('../features/workouts/focusFlow').catch(() => {})
      prefetchSheets()
      prefetchExerciseForm()
    }
    void whenSplashLeaving().then(() => {
      if (cancelled) return
      timer = window.setTimeout(() => {
        if (navigator.onLine) run()
        else window.addEventListener('online', run, { once: true })
      }, PREFETCH_DELAY_MS)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.removeEventListener('online', run)
    }
  }, [signedIn])

  return null
}
