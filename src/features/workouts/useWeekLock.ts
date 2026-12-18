import { useEffect, useState } from 'react'
import { lockState, type DatedDraft, type LockState } from './week'

const RECHECK_MS = 30_000

/**
 * Current lock state of a draft (spec 06 §4.4.6). Re-checked when the app becomes visible and on a
 * 30 second timer, so the week closing under an open screen is noticed within seconds. The timer
 * only exists for drafts that have a week; a draft without sets never closes.
 */
export function useWeekLock(draft: DatedDraft | null): LockState {
  const [now, setNow] = useState(() => new Date())
  const dated = draft?.workoutDate != null

  useEffect(() => {
    if (!dated) return
    const bump = () => setNow(new Date())
    const onVisible = () => {
      if (!document.hidden) bump()
    }
    const timer = window.setInterval(bump, RECHECK_MS)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [dated])

  return draft ? lockState(draft, now) : 'open'
}
