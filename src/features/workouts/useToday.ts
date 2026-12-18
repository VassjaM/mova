import { useEffect, useState } from 'react'
import { deviceTimeZone, localDateIn } from './week'

const todayLocal = (): string => localDateIn(deviceTimeZone(), new Date())

/**
 * Today's local date ('YYYY-MM-DD'). Updates when the app becomes visible and at the next local
 * midnight, so a screen left open across midnight does not show yesterday.
 */
export function useToday(): string {
  const [today, setToday] = useState(todayLocal)

  useEffect(() => {
    const refresh = () => setToday(todayLocal())
    const onVisible = () => {
      if (!document.hidden) refresh()
    }
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(refresh, nextMidnight.getTime() - now.getTime() + 1000)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [today])

  return today
}
