import { useEffect, useState } from 'react'
import { deviceTimeZone, localDateIn } from './week'

export function clockText(sec: number): string {
  const s = String(sec % 60).padStart(2, '0')
  if (sec < 3600) return `${Math.floor(sec / 60)}:${s}`
  return `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${s}`
}

/** Elapsed workout seconds, ticking once a second while `enabled` (times on). */
export function useElapsed(startedAt: string, enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [enabled])
  return Math.max(Math.floor((now - new Date(startedAt).getTime()) / 1000), 0)
}

/** The clock shows only with times on, and not for a workout started on an earlier day. */
export function clockVisible(startedAt: string, showTimes: boolean): boolean {
  const zone = deviceTimeZone()
  return showTimes && localDateIn(zone, new Date(startedAt)) === localDateIn(zone, new Date())
}
