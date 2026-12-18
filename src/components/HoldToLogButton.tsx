import {
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
  type Ref,
} from 'react'
import { setArc } from '../animations/arc'
import {
  CHECK_PATH,
  RING_PATH,
  buildComplete,
  buildKeyboardFill,
  buildPress,
  buildReset,
  buildRelease,
  buildTapPress,
  type HoldParts,
  type Progress,
} from '../animations/holdToLog'
import { useReducedMotion } from '../animations/useReducedMotion'
import { haptics } from '../lib/haptics'
import { useGSAP } from '../lib/gsap'
import { sequence } from '../lib/motion'

/** Finger movement beyond this means the user is scrolling or swiping: cancel (spec 01 §9.5). */
const MOVE_CANCEL_PX = 10
/** A release below this progress counts as a tap, not an attempt to hold. */
const TAP_THRESHOLD = 0.25
const HINT_MS = sequence.holdToLog.tapHint * 1000

/** `filling` is the fast ring fill for keyboard, assistive tech and tap mode (spec 01 §9.7). */
export type HoldState = 'idle' | 'holding' | 'filling' | 'releasing' | 'completing' | 'done'

export interface HoldToLogHandle {
  /**
   * Return to idle after `done` (e.g. when the next set becomes active). Safe to call during
   * `completing`: the completion jumps to its end first, so the button never stays `done`.
   */
  reset: () => void
}

export interface HoldToLogButtonProps {
  /** Fires once at completion, never waits for the animation. */
  onComplete: () => void
  /** Hold or press cancelled before completion, with the progress reached (0-100). */
  onCancel?: (progressPercent: number) => void
  /** Released too early to be a hold attempt: the helper text highlights. */
  onTapHint?: () => void
  /** `hold` is the default; `tap` is the user-setting alternative (spec 01 §9.7). */
  mode?: 'hold' | 'tap'
  disabled?: boolean
  /** Accessible name, e.g. "Log set 2 of 4". */
  label?: string
  /** Announced to screen readers on completion. */
  announcement?: string
  /** Replaces the helper text below the button, e.g. "HOLD TO LOG AN EXTRA SET". */
  helperText?: string
  ref?: Ref<HoldToLogHandle>
}

export function HoldToLogButton({
  onComplete,
  onCancel,
  onTapHint,
  mode = 'hold',
  disabled = false,
  label = 'Log set',
  announcement = 'Set logged',
  helperText,
  ref,
}: HoldToLogButtonProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const discRef = useRef<SVGCircleElement>(null)
  const ringRef = useRef<SVGPathElement>(null)
  const checkRef = useRef<SVGPathElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  const progress = useRef<Progress>({ value: 0 })
  const stateRef = useRef<HoldState>('idle')
  const activeAnimation = useRef<gsap.core.Animation | null>(null)
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null)
  const hintTimer = useRef<number>(0)
  // True while Enter auto-repeats, so its synthetic clicks cannot log a second set
  const enterRepeating = useRef(false)

  const [state, setStateValue] = useState<HoldState>('idle')
  const [hint, setHint] = useState(false)
  const [announced, setAnnounced] = useState('')
  const reduced = useReducedMotion()
  const helperId = useId()
  const descriptionId = useId()

  const setState = (next: HoldState) => {
    stateRef.current = next
    setStateValue(next)
  }

  const getParts = (): HoldParts | null => {
    const stage = stageRef.current
    const disc = discRef.current
    const ring = ringRef.current
    const check = checkRef.current
    const labelEl = labelRef.current
    if (!stage || !disc || !ring || !check || !labelEl) return null
    return { stage, disc, ring, check, label: labelEl }
  }

  const { contextSafe } = useGSAP(
    () => {
      // Hide the fill ring at rest (a round cap would show a dot)
      if (ringRef.current) setArc(ringRef.current, 0)
    },
    { scope: rootRef },
  )

  const replaceAnimation = (next: gsap.core.Animation) => {
    activeAnimation.current = next
  }

  // Completion: state first, data callback at t = 0, animation afterwards
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const complete = contextSafe(() => {
    const parts = getParts()
    if (!parts || (stateRef.current !== 'holding' && stateRef.current !== 'filling')) return
    setState('completing')
    pointer.current = null
    progress.current.value = 1
    activeAnimation.current?.kill()
    setAnnounced(announcement)
    haptics.success()
    onComplete()

    const tl = buildComplete(parts, { reduced })
    tl.eventCallback('onComplete', () => setState('done'))
    replaceAnimation(tl)
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const startHold = contextSafe(() => {
    const parts = getParts()
    const current = stateRef.current
    if (!parts || disabled || current === 'completing' || current === 'done' || current === 'filling') return
    // Re-press during snap-back continues from the current fill, no restart
    activeAnimation.current?.kill()
    setState('holding')
    replaceAnimation(
      mode === 'tap'
        ? buildTapPress(parts, reduced)
        : buildPress(parts, progress.current, { reduced, onComplete: complete }),
    )
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const cancel = contextSafe((reason: 'release' | 'other' = 'other') => {
    const parts = getParts()
    if (!parts || stateRef.current !== 'holding') return
    const reached = progress.current.value
    const isTap = mode === 'hold' && reached < TAP_THRESHOLD
    // Free the button even if the matching pointerup never arrives (blur, lost capture)
    pointer.current = null

    setState('releasing')
    onCancel?.(Math.round(reached * 100))
    // The hint explains a short release; after a scroll, blur or app switch it would be noise
    if (isTap && reason === 'release') {
      onTapHint?.()
      setHint(true)
      window.clearTimeout(hintTimer.current)
      hintTimer.current = window.setTimeout(() => setHint(false), HINT_MS)
    }

    activeAnimation.current?.kill()
    replaceAnimation(
      buildRelease(parts, progress.current, {
        reduced,
        tap: isTap && reason === 'release',
        onComplete: () => {
          if (stateRef.current === 'releasing') setState('idle')
        },
      }),
    )
  })

  // Keyboard, assistive tech and a tap-mode release: fill the ring fast, then complete.
  // `holding` is only valid here for tap mode, where the press had no fill.
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const fillThenComplete = contextSafe(() => {
    const parts = getParts()
    const current = stateRef.current
    if (!parts || disabled || (current !== 'idle' && current !== 'releasing' && current !== 'holding')) return
    activeAnimation.current?.kill()
    setState('filling')
    pointer.current = null
    replaceAnimation(buildKeyboardFill(parts, progress.current, complete))
  })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in handlers and GSAP callbacks
  const reset = contextSafe(() => {
    const parts = getParts()
    if (!parts) return
    if (stateRef.current === 'completing') {
      // Jump the completion to its end so a quick reset is not dropped
      activeAnimation.current?.progress(1)
      setState('done')
    }
    if (stateRef.current !== 'done') return
    setAnnounced('')
    replaceAnimation(
      buildReset(parts, progress.current, { reduced, onComplete: () => setState('idle') }),
    )
  })

  useImperativeHandle(ref, () => ({ reset }))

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

  // Becoming disabled mid-hold cancels it
  useEffect(() => {
    if (disabled) cancelFromWindow()
  }, [disabled])

  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // Only the first pointer counts; extra fingers are ignored, not cancelled
    if (!event.isPrimary || event.button !== 0 || pointer.current || disabled) return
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
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_CANCEL_PX) {
      cancel('other')
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current?.id !== event.pointerId) return
    pointer.current = null
    if (stateRef.current !== 'holding') return
    if (mode === 'tap') fillThenComplete()
    else cancel('release')
  }

  const onPointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current?.id !== event.pointerId) return
    pointer.current = null
    cancel('other')
  }

  const helper = helperText ?? (mode === 'tap' ? 'Tap to log' : 'Hold to log')
  const instructions =
    mode === 'tap'
      ? 'Tap to log. With a keyboard, press Enter.'
      : 'Press and hold to log. With a keyboard, press Enter.'

  return (
    <div ref={rootRef} className={`inline-flex flex-col items-center gap-3 ${disabled ? 'opacity-40' : ''}`}>
      <button
        type="button"
        data-state={state}
        data-disabled={disabled || undefined}
        aria-label={label}
        aria-describedby={`${helperId} ${descriptionId}`}
        aria-disabled={disabled || undefined}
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
        // No selection, loupe, callout or scroll while holding (iOS long-press side effects)
        className="relative size-28 touch-none select-none rounded-full [-webkit-touch-callout:none]"
      >
        <span ref={stageRef} className="absolute inset-0 block">
          <svg viewBox="0 0 112 112" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <circle ref={discRef} cx="56" cy="56" r="44" className="fill-surface-2" />
            <circle cx="56" cy="56" r="52" fill="none" strokeWidth="4" className="stroke-surface-3" />
            <path
              ref={ringRef}
              d={RING_PATH}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary-text"
            />
            <path
              ref={checkRef}
              d={CHECK_PATH}
              fill="none"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary-ink opacity-0"
            />
          </svg>
          <span
            ref={labelRef}
            className="type-display-s absolute inset-0 grid place-items-center text-text-hi"
            aria-hidden="true"
          >
            Log
          </span>
        </span>
      </button>
      <p
        id={helperId}
        className={`type-label transition-colors ${hint ? 'text-text-hi' : 'text-text-mid'}`}
      >
        {helper}
      </p>
      <span id={descriptionId} className="sr-only">
        {instructions}
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {announced}
      </span>
    </div>
  )
}
