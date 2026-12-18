import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { formatClock } from '../lib/format'
import { haptics } from '../lib/haptics'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { Button } from './Button'
import { MorphLabel } from './MorphLabel'

export interface RestState {
  /** ISO time the rest ends. The truth is this timestamp, so a locked phone never drifts. */
  endsAt: string
  totalSec: number
}

export interface RestSlotProps {
  rest: RestState | null
  onAdjust: (deltaSec: number) => void
  onSkip: () => void
  /** The GO state has been shown long enough: clear the rest. */
  onEnd: () => void
}

const remainingMs = (rest: RestState) => Math.max(new Date(rest.endsAt).getTime() - Date.now(), 0)

/**
 * The rest row (spec 06 §4.4.5, times on only). The 48 px slot is reserved by the parent; this
 * component fades in and out inside it and keeps the last rest on screen while it fades out.
 */
export function RestSlot({ rest, onAdjust, onSkip, onEnd }: RestSlotProps) {
  const [shown, setShown] = useState<RestState | null>(rest)
  const rowRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  if (rest && rest !== shown) setShown(rest)

  useGSAP(
    () => {
      const row = rowRef.current
      if (!row) return
      if (rest) {
        // F11 enter
        gsap.fromTo(
          row,
          reduced ? { opacity: 0 } : { opacity: 0, y: sequence.focus.restEnterY },
          { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy },
        )
      } else if (shown) {
        gsap.to(row, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => setShown(null) })
      }
    },
    // A new rest replaces a running one without re-running the enter (same endsAt object identity changes only on start)
    { dependencies: [rest === null], revertOnUpdate: false },
  )

  if (!shown) return null
  return (
    <div ref={rowRef} className="w-full">
      <RestRow rest={shown} active={rest !== null} onAdjust={onAdjust} onSkip={onSkip} onEnd={onEnd} />
    </div>
  )
}

function RestRow({ rest, active, onAdjust, onSkip, onEnd }: { rest: RestState; active: boolean } & Omit<RestSlotProps, 'rest'>) {
  const barRef = useRef<HTMLSpanElement>(null)
  const [seconds, setSeconds] = useState(() => Math.ceil(remainingMs(rest) / 1000))
  const [over, setOver] = useState(() => remainingMs(rest) === 0)
  const [announce, setAnnounce] = useState('')
  const latest = useRef({ onEnd })
  useEffect(() => {
    latest.current = { onEnd }
  })

  useEffect(() => {
    if (!active) return
    let frame = 0
    let lastSecond = -1
    let finished = false
    const tick = () => {
      const left = remainingMs(rest)
      // F12: the bar is written straight to the element, no React state per frame
      if (barRef.current) barRef.current.style.transform = `scaleX(${rest.totalSec > 0 ? Math.min(left / (rest.totalSec * 1000), 1) : 0})`
      const sec = Math.ceil(left / 1000)
      if (sec !== lastSecond) {
        lastSecond = sec
        setSeconds(sec)
      }
      if (left === 0 && !finished) {
        finished = true
        setOver(true)
        setAnnounce('Rest over')
        haptics.success()
        return
      }
      if (left > 0) frame = requestAnimationFrame(tick)
    }
    setOver(false)
    setAnnounce('')
    tick()
    return () => cancelAnimationFrame(frame)
  }, [rest, active])

  // "GO" stays for a moment, then the row empties
  useEffect(() => {
    if (!over || !active) return
    const timer = window.setTimeout(() => latest.current.onEnd(), sequence.focus.goHold * 1000)
    return () => window.clearTimeout(timer)
  }, [over, active])

  return (
    <div className="flex h-12 items-center gap-3">
      <span className="type-label w-10 shrink-0 text-text-mid">
        <MorphLabel active={over} idle="REST" done="GO" />
      </span>
      {/* Digits tick once per second without animation (a roll every second would be noise) */}
      <span className="type-display-xs tabular w-[4ch] shrink-0 text-text-hi" aria-hidden="true">
        {formatClock(seconds)}
      </span>
      <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <span ref={barRef} className="block h-full origin-left rounded-full bg-primary-text" style={{ transform: 'scaleX(1)' }} />
      </span>
      <Button variant="ghost" size="s" className="px-2" aria-label="15 seconds less rest" onClick={() => onAdjust(-15)}>
        −15
      </Button>
      <Button variant="ghost" size="s" className="px-2" aria-label="15 seconds more rest" onClick={() => onAdjust(15)}>
        +15
      </Button>
      <Button variant="ghost" size="s" className="px-2" onClick={onSkip}>
        SKIP
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  )
}
