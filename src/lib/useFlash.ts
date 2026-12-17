import { useCallback, useEffect, useRef, useState } from 'react'
import { sequence } from './motion'

/**
 * A flag that turns on and falls back by itself (COPIED, SAVED, CHANGED labels, spec 05 A8).
 * The timer is cleared on unmount, and a new trigger restarts it.
 */
export function useFlash(seconds: number = sequence.auth.copiedHold): [boolean, () => void, () => void] {
  const [on, setOn] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const trigger = useCallback(() => {
    clearTimeout(timer.current)
    setOn(true)
    timer.current = setTimeout(() => setOn(false), seconds * 1000)
  }, [seconds])

  const clear = useCallback(() => {
    clearTimeout(timer.current)
    setOn(false)
  }, [])

  return [on, trigger, clear]
}
