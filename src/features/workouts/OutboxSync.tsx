import { useEffect } from 'react'
import { useAuth } from '../auth/useAuth'
import { flushFavourites } from '../exercises/favourites'
import { flushOutbox } from './outbox'

/**
 * Uploads queued workouts by itself (spec 06 §10.3): once the user is signed in, when the network
 * comes back and when the app becomes visible. No timers: the volume is tiny and a retry is cheap.
 */
export function OutboxSync() {
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.userId : null

  useEffect(() => {
    if (!userId) return
    const run = () => {
      void flushOutbox(userId)
      void flushFavourites(userId)
    }
    const onVisible = () => {
      if (!document.hidden) run()
    }
    run()
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId])

  return null
}
