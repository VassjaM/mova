import { useEffect, useEffectEvent, useId, useRef, useState, type PointerEvent } from 'react'
import { setArc } from '../../animations/arc'
import {
  DEMO_CHECK_PATH,
  DEMO_RING_PATH,
  buildDemoComplete,
  buildDemoFill,
  buildDemoNudge,
  buildDemoPress,
  buildDemoRelease,
  buildDemoReset,
  hasNudgePlayed,
  markNudgePlayed,
  type DemoParts,
  type DemoProgress,
} from '../../animations/landingMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useGSAP } from '../../lib/gsap'
import { sequence } from '../../lib/motion'

/** Finger movement beyond this means the user is scrolling: cancel (spec 01 §9.5). */
const MOVE_CANCEL_PX = 10
/** A release below this progress counts as a tap, not an attempt to hold. */
const TAP_THRESHOLD = 0.25
const HINT_MS = sequence.holdToLog.tapHint * 1000

type DemoState = 'idle' | 'holding' | 'filling' | 'releasing' | 'completing' | 'done'

/**
 * Try-it hold-to-log for the start page (spec 11 §6.5). Looks and feels like the real button
 * (spec 01 §9) but logs nothing, stores nothing and has no MorphSVG. Chalk only, never gold.
 */
export function HoldDemo({ revealed }: { revealed: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLSpanElement>(null)
  const discRef = useRef<SVGCircleElement>(null)
  const ringRef = useRef<SVGPathElement>(null)
  const checkRef = useRef<SVGPathElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  const progress = useRef<DemoProgress>({ value: 0 })
  const stateRef = useRef<DemoState>('idle')
  const activeAnimation = useRef<gsap.core.Animation | null>(null)
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null)
  const hintTimer = useRef<number>(0)
  // True while Enter auto-repeats, so its synthetic clicks cannot complete the demo twice
  const enterRepeating = useRef(false)
  const touched = useRef(false)

  const [state, setStateValue] = useState<DemoState>('idle')
  const [hint, setHint] = useState(false)
  const [announced, setAnnounced] = useState('')
  const reduced = useReducedMotion()
  const helperId = useId()
  const descriptionId = useId()

  const setState = (next: DemoState) => {
    stateRef.current = next
    setStateValue(next)
  }

  const getParts = (): DemoParts | null => {
    const stage = stageRef.current
    const disc = discRef.current
    const ring = ringRef.current
    const check = checkRef.current
    const label = labelRef.current
    if (!stage || !disc || !ring || !check || !label) return null
    return { stage, disc, ring, check, label }
  }

  const { contextSafe } = useGSAP(
    () => {
      // Hide the fill ring at rest (a round cap would show a dot)
      if (ringRef.current) setArc(ringRef.current, 0)
    },
    { scope: rootRef },
  )

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const reset = contextSafe(() => {
    const parts = getParts()
    if (!parts) return
    activeAnimation.current = buildDemoReset(parts, progress.current, {
      reduced,
      onComplete: () => {
        setAnnounced('')
        setState('idle')
      },
    })
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const complete = contextSafe(() => {
    const parts = getParts()
    if (!parts || (stateRef.current !== 'holding' && stateRef.current !== 'filling')) return
    setState('completing')
    pointer.current = null
    progress.current.value = 1
    activeAnimation.current?.kill()
    setAnnounced("Logged. That's all it takes.")
    const tl = buildDemoComplete(parts, { reduced })
    tl.eventCallback('onComplete', () => {
      setState('done')
      reset()
    })
    activeAnimation.current = tl
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const startHold = contextSafe(() => {
    const parts = getParts()
    const current = stateRef.current
    if (!parts || current === 'completing' || current === 'done' || current === 'filling') return
    touched.current = true
    // Re-press during snap-back continues from the current fill, no restart
    activeAnimation.current?.kill()
    setState('holding')
    activeAnimation.current = buildDemoPress(parts, progress.current, { reduced, onComplete: complete })
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const cancel = contextSafe((reason: 'release' | 'other' = 'other') => {
    const parts = getParts()
    if (!parts || stateRef.current !== 'holding') return
    const isTap = progress.current.value < TAP_THRESHOLD
    pointer.current = null
    setState('releasing')
    // The hint explains a short release; after a scroll, blur or app switch it would be noise
    if (isTap && reason === 'release') {
      setHint(true)
      window.clearTimeout(hintTimer.current)
      hintTimer.current = window.setTimeout(() => setHint(false), HINT_MS)
    }
    activeAnimation.current?.kill()
    activeAnimation.current = buildDemoRelease(parts, progress.current, {
      reduced,
      onComplete: () => {
        if (stateRef.current === 'releasing') setState('idle')
      },
    })
  })

  // Keyboard and assistive tech: the ring fills fast, then the completion plays
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const fillThenComplete = contextSafe(() => {
    const parts = getParts()
    const current = stateRef.current
    if (!parts || (current !== 'idle' && current !== 'releasing')) return
    touched.current = true
    activeAnimation.current?.kill()
    setState('filling')
    pointer.current = null
    activeAnimation.current = buildDemoFill(parts, progress.current, complete)
  })

  // First reveal hint (L5): once per page load, only if untouched, never under reduced motion
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in GSAP callbacks
  const nudge = contextSafe(() => {
    const parts = getParts()
    if (!parts || reduced || touched.current || hasNudgePlayed() || stateRef.current !== 'idle') return
    markNudgePlayed()
    activeAnimation.current = buildDemoNudge(parts, progress.current)
  })
  const runNudge = useEffectEvent(nudge)
  useEffect(() => {
    if (revealed) runNudge()
  }, [revealed])

  // Tab switches or window blur must never let a hold finish in the background
  const cancelFromWindow = useEffectEvent(() => cancel('other'))
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) cancelFromWindow()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', cancelFromWindow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', cancelFromWindow)
    }
  }, [])

  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // Only the first pointer counts; extra fingers are ignored, not cancelled
    if (!event.isPrimary || event.button !== 0 || pointer.current) return
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    try {
      // Leaving the bounds must not cancel; only movement does
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Capture can fail for synthetic pointers; the hold still works
    }
    startHold()
  }

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const start = pointer.current
    if (!start || start.id !== event.pointerId) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_CANCEL_PX) cancel('other')
  }

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current?.id !== event.pointerId) return
    pointer.current = null
    if (stateRef.current === 'holding') cancel('release')
  }

  const onPointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current?.id !== event.pointerId) return
    pointer.current = null
    cancel('other')
  }

  return (
    <div ref={rootRef} className="inline-flex flex-col items-center gap-3">
      <button
        type="button"
        data-state={state}
        aria-label="Try hold to log"
        aria-describedby={`${helperId} ${descriptionId}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.repeat) enterRepeating.current = true
        }}
        onKeyUp={() => {
          enterRepeating.current = false
        }}
        onContextMenu={(event) => event.preventDefault()}
        // detail 0 = keyboard or assistive tech; pointer clicks are handled by the pointer events
        onClick={(event) => {
          if (event.detail === 0 && !enterRepeating.current) fillThenComplete()
        }}
        // No selection, loupe or callout while holding. pan-y (not none): this disc sits in a scrolling page, a vertical swipe scrolls and ends the hold via pointercancel
        className="relative size-28 touch-pan-y select-none rounded-full [-webkit-touch-callout:none]"
      >
        <span ref={stageRef} className="absolute inset-0 block">
          <svg viewBox="0 0 112 112" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <circle ref={discRef} cx="56" cy="56" r="44" className="fill-surface-2" />
            <circle cx="56" cy="56" r="52" fill="none" strokeWidth="4" className="stroke-surface-3" />
            <path
              ref={ringRef}
              d={DEMO_RING_PATH}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary-text"
            />
            <path
              ref={checkRef}
              d={DEMO_CHECK_PATH}
              fill="none"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary-ink opacity-0"
            />
          </svg>
          <span ref={labelRef} className="type-display-s absolute inset-0 grid place-items-center text-text-hi" aria-hidden="true">
            Log
          </span>
        </span>
      </button>
      <p id={helperId} className={`type-label transition-colors ${hint ? 'text-text-hi' : 'text-text-mid'}`}>
        Hold to log
      </p>
      <span id={descriptionId} className="sr-only">
        Press and hold. With a keyboard, press Enter. This is a demo, nothing is saved.
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {announced}
      </span>
    </div>
  )
}
