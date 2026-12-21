import { useEffect } from 'react'
import { useToday } from '../workouts/useToday'
import { purgeWrappedIfClosed } from './useWrappedStats'

/**
 * Drops the Wrapped data outside the window (spec 09 §11, Q2): at app start, when the app returns
 * to the foreground (useToday re-reads the date then) and when the date rolls over.
 */
export function WrappedPurge() {
  const today = useToday()
  useEffect(() => {
    purgeWrappedIfClosed(today)
  }, [today])
  return null
}
