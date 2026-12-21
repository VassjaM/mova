import { useEffect } from 'react'
import { useAuth } from '../features/auth/useAuth'
import { prefetchSheets } from './sheets'
import { whenSplashLeaving } from './splash'

// Safari has no reliable requestIdleCallback: wait a fixed moment after the splash instead
const PREFETCH_DELAY_MS = 1500

/**
* Signed in and online: load the focus flow and sheet chunks shortly after boot. Imported modules stay in memory,
 * so a workout started later, offline or after a deploy, never needs the network for code (spec 10 §3.3 step 5, P4).
 */
export function FocusFlowPrefetch() {
  const { state } = useAuth()
  const signedIn = state.status === 'signedIn'

  useEffect(() => {
    if (!signedIn) return
    let timer: number | undefined
    let cancelled = false
    void whenSplashLeaving().then(() => {
      if (cancelled) return
      timer = window.setTimeout(() => {
        if (!navigator.onLine) return
        void import('../features/workouts/focusFlow')
        prefetchSheets()
      }, PREFETCH_DELAY_MS)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [signedIn])

  return null
}
