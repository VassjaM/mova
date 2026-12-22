import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AUTO_REPEAT_DELAY_MS, AUTO_REPEAT_INTERVAL_MS, AXIS_LOCK_PX, AXIS_MAX_ANGLE_DEG, NUMBER_DRAG_STEP_PX, TAP_MAX_MS } from '../animations/gesture'
import { useReducedMotion } from '../animations/useReducedMotion'
import { cleanDigits, digitsOverLimit, digitsToSeconds, displayDigits, secondsToDigits } from '../lib/timeInput'
import { formatNumber, roundToStep } from '../lib/format'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { Button } from './Button'
import { RollingNumber } from './RollingNumber'

export interface StepperProps {
  value: number
  step: number
  min?: number
  max: number
  /** Short unit shown beside the value, e.g. "KG". Empty = none. */
  unit: string
  /** Spoken unit, e.g. "kilograms". */
  unitName: string
  label: string
  onChange: (value: number) => void
  disabled?: boolean
  /** `row` is the original layout; `column` and `compact` are for the focus screen (spec 06 §4.4.3). */
  layout?: 'row' | 'column' | 'compact'
  /** Vertical drag on the value changes it (12 px per step). */
  draggable?: boolean
  /** A tap on the value opens inline typing. */
  editable?: boolean
  /** Holding - or + repeats the step after 400 ms. */
  autoRepeat?: boolean
  /** Display text of a value, e.g. "0:45". */
  format?: (value: number) => string
  /** Grid typed values snap to (default = step), e.g. 0.25 kg. */
  grid?: number
  /** Spoken noun for the buttons, e.g. "extra weight" (default: the label in lower case). */
  name?: string
  valueText?: (value: number) => string
  /** After a tap, the end of a drag or auto-repeat, or a typed commit: the moment to persist. */
  onSettled?: (value: number) => void
  /** Typing takes digits that fill h:mm:ss from the right; the value is seconds (spec 12 §6.2.3). */
  timeEntry?: boolean
  /** Typing an empty value commits `min` instead of keeping the old value (cardio distance: no distance). */
  emptyClears?: boolean
  /** Spoken size of one step for the buttons (default: step + unit), e.g. '1 minute' when the value is in seconds. */
  stepText?: string
}

/** The typing field of a time: digits fill from the right, an over-long value shows its limit. */
function TimeField({ initial, className, onDone }: { initial: string; className: string; onDone: (digits: string | null) => void }) {
  const [digits, setDigits] = useState(initial)
  const errorId = useId()
  const over = digitsOverLimit(digits)
  return (
    <>
      <input
        autoFocus
        inputMode="numeric"
        autoComplete="off"
        value={displayDigits(digits)}
        placeholder="h:mm:ss"
        aria-label="Time, type digits for hours, minutes and seconds"
        aria-describedby={over ? errorId : undefined}
        onFocus={(event) => event.currentTarget.select()}
        // Leading zeros are dropped, so Backspace on "0:02" empties the field
        onChange={(event) => setDigits(cleanDigits(event.target.value).replace(/^0+/, ''))}
        onBlur={() => onDone(digits)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          else if (event.key === 'Escape') onDone(null)
        }}
        className={`${className} tabular w-full min-w-0 bg-transparent text-center text-text-hi`}
      />
      {over ? (
        <p id={errorId} role="alert" className="type-body-s absolute inset-x-0 top-full text-center text-text-mid">
          Up to 24 hours.
        </p>
      ) : null}
    </>
  )
}

const MinusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M5 12h14" />
  </svg>
)

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
)

const Chevron = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up ? 'M2.5 7.5L6 4l3.5 3.5' : 'M2.5 4.5L6 8l3.5-3.5'} />
  </svg>
)

const ANGLE_TAN = Math.tan((AXIS_MAX_ANGLE_DEG * Math.PI) / 180)

export function Stepper({
  value,
  step,
  min = 0,
  max,
  unit,
  unitName,
  label,
  onChange,
  disabled = false,
  layout = 'row',
  draggable = false,
  editable = false,
  autoRepeat = false,
  format,
  grid,
  name,
  valueText,
  onSettled,
  timeEntry = false,
  emptyClears = false,
  stepText,
}: StepperProps) {
  // Latest value, so several taps before a re-render still add up correctly
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])
  const reduced = useReducedMotion()
  const valueRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [typing, setTyping] = useState(false)
  const precision = Math.min(step, grid ?? step)

  // Returns true when the value changed
  const commit = (next: number): boolean => {
    const clamped = roundToStep(Math.min(Math.max(next, min), max), precision)
    if (clamped === latest.current) return false
    latest.current = clamped
    onChange(clamped)
    return true
  }
  const nudge = (delta: number) => commit(latest.current + delta)

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const keys: Record<string, () => void> = {
      ArrowUp: () => nudge(step),
      ArrowDown: () => nudge(-step),
      PageUp: () => nudge(step * 10),
      PageDown: () => nudge(-step * 10),
      Home: () => commit(min),
      End: () => commit(max),
    }
    const action = keys[event.key]
    if (!action || disabled) return
    event.preventDefault()
    action()
    onSettled?.(latest.current)
  }

  // ---- auto-repeat on - / + ----
  const repeat = useRef<{ delay?: number; interval?: number; start: { x: number; y: number }; fired: boolean } | null>(null)
  const stopRepeat = () => {
    const r = repeat.current
    if (!r) return
    window.clearTimeout(r.delay)
    window.clearInterval(r.interval)
    if (r.fired) onSettled?.(latest.current)
    // Keep the record one tick longer, so the click that follows the release can be swallowed
    window.setTimeout(() => {
      if (repeat.current === r) repeat.current = null
    }, 0)
  }
  useEffect(() => () => stopRepeat(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const repeatHandlers = (direction: 1 | -1) =>
    autoRepeat
      ? {
          onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
            if (disabled || event.button !== 0) return
            const r = { start: { x: event.clientX, y: event.clientY }, fired: false } as NonNullable<typeof repeat.current>
            repeat.current = r
            r.delay = window.setTimeout(() => {
              r.fired = true
              r.interval = window.setInterval(() => {
                // Stop at the bound
                if (!nudge(direction * step)) window.clearInterval(r.interval)
              }, AUTO_REPEAT_INTERVAL_MS)
            }, AUTO_REPEAT_DELAY_MS)
          },
          onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
            const r = repeat.current
            if (r && Math.hypot(event.clientX - r.start.x, event.clientY - r.start.y) > AXIS_LOCK_PX) stopRepeat()
          },
          onPointerUp: stopRepeat,
          onPointerCancel: stopRepeat,
          onPointerLeave: stopRepeat,
        }
      : {}

  // A press that repeated must not also count as a click
  const stepClick = (delta: number) => () => {
    if (repeat.current?.fired) return
    nudge(delta)
    onSettled?.(latest.current)
  }

  // ---- vertical drag and tap on the value ----
  const touch = useRef<{ id: number; x: number; y: number; t: number; startValue: number; locked: 'drag' | 'other' | null } | null>(null)

  const onValueDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || typing || !(draggable || editable) || !event.isPrimary || touch.current) return
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, startValue: latest.current, locked: null }
  }
  const onValueMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = touch.current
    if (!s || s.id !== event.pointerId) return
    const dx = event.clientX - s.x
    const dy = event.clientY - s.y
    if (s.locked === null) {
      if (Math.hypot(dx, dy) < AXIS_LOCK_PX) return
      // Outside the horizontal cone = a number drag; otherwise the exercise swipe owns the gesture
      s.locked = draggable && Math.abs(dy) > Math.abs(dx) * ANGLE_TAN ? 'drag' : 'other'
      if (s.locked === 'drag') {
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
      }
    }
    if (s.locked !== 'drag') return
    event.stopPropagation()
    commit(s.startValue + Math.round(-dy / NUMBER_DRAG_STEP_PX) * step)
  }
  const onValueUp = (event: PointerEvent<HTMLDivElement>) => {
    const s = touch.current
    if (!s || s.id !== event.pointerId) return
    touch.current = null
    const cancelled = event.type === 'pointercancel'
    if (s.locked === 'drag') {
      setDragging(false)
      onSettled?.(latest.current)
      return
    }
    // A short press without movement is a tap: type the value
    const moved = Math.hypot(event.clientX - s.x, event.clientY - s.y)
    if (!cancelled && editable && s.locked === null && moved <= AXIS_LOCK_PX && event.timeStamp - s.t <= TAP_MAX_MS) setTyping(true)
  }

  useGSAP(
    () => {
      const el = valueRef.current
      if (!el) return
      // F6: the value lifts a little while dragged (no scale with reduced motion)
      gsap.to(el, {
        scale: dragging && !reduced ? sequence.focus.numberLift : 1,
        duration: dragging ? duration.press : duration.fast,
        ease: ease.snappy,
      })
    },
    { dependencies: [dragging, reduced], revertOnUpdate: false },
  )

  const finishTime = (digits: string | null) => {
    setTyping(false)
    if (digits === null) return
    commit(digitsToSeconds(digits))
    onSettled?.(latest.current)
  }

  const finishTyping = (text: string | null) => {
    setTyping(false)
    if (text === null) return
    if (emptyClears && text.trim() === '') {
      commit(min)
      onSettled?.(latest.current)
      return
    }
    const parsed = Number(text.trim().replace(',', '.'))
    if (text.trim() === '' || !Number.isFinite(parsed)) return // invalid: keep the old value
    const g = grid ?? step
    commit(Math.round(parsed / g) * g)
    onSettled?.(latest.current)
  }

  const noun = name ?? label.toLowerCase()
  const display = format ? format(value) : formatNumber(value)
  const spoken = valueText ? valueText(value) : `${display} ${unitName}`
  const numberSize = layout === 'compact' ? 'type-display-xs' : layout === 'column' ? 'type-display-l' : 'type-display-xl'
  const interactive = draggable || editable

  const valueNode = typing && timeEntry ? (
    <TimeField initial={secondsToDigits(value)} className={numberSize} onDone={finishTime} />
  ) : typing ? (
    <input
      autoFocus
      defaultValue={emptyClears && value <= min ? '' : formatNumber(value)}
      inputMode={step % 1 === 0 && (grid ?? step) % 1 === 0 ? 'numeric' : 'decimal'}
      aria-label={`${label} in ${unitName}`}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => finishTyping(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        else if (event.key === 'Escape') finishTyping(null)
      }}
      className={`${numberSize} tabular w-full min-w-0 bg-transparent text-center text-text-hi`}
    />
  ) : (
    <RollingNumber value={value} format={format} />
  )

  const valueZone = (
    <div
      ref={valueRef}
      role="spinbutton"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={spoken}
      aria-disabled={disabled || undefined}
      aria-hidden={typing || undefined}
      data-dragging={dragging || undefined}
      onKeyDown={onKeyDown}
      onPointerDown={onValueDown}
      onPointerMove={onValueMove}
      onPointerUp={onValueUp}
      onPointerCancel={onValueUp}
      className={[
        numberSize,
        'relative rounded-s text-text-hi select-none',
        // Number zones are the one place that owns vertical touch (spec 06 §5.1)
        draggable ? 'touch-none' : '',
        layout === 'column' ? 'flex min-h-22 w-full items-center justify-center' : '',
        interactive && layout !== 'compact' ? 'cursor-ns-resize' : '',
      ].join(' ')}
    >
      {valueNode}
    </div>
  )

  const minus = (
    <Button
      variant="secondary"
      size={layout === 'compact' ? 'icon' : layout === 'column' ? 'l' : 'icon-l'}
      className={layout === 'column' ? 'flex-1 px-0' : undefined}
      icon={<MinusIcon />}
      aria-label={`Decrease ${noun} by ${stepText ?? `${formatNumber(step)} ${unitName}`}`}
      disabled={disabled || value <= min}
      onClick={stepClick(-step)}
      {...repeatHandlers(-1)}
    />
  )
  const plus = (
    <Button
      variant="secondary"
      size={layout === 'compact' ? 'icon' : layout === 'column' ? 'l' : 'icon-l'}
      className={layout === 'column' ? 'flex-1 px-0' : undefined}
      icon={<PlusIcon />}
      aria-label={`Increase ${noun} by ${stepText ?? `${formatNumber(step)} ${unitName}`}`}
      disabled={disabled || value >= max}
      onClick={stepClick(step)}
      {...repeatHandlers(1)}
    />
  )

  if (layout === 'compact') {
    return (
      <div className={`flex items-center justify-between gap-3 ${disabled ? 'opacity-40' : ''}`}>
        <span className="type-label text-text-mid">{label}</span>
        <div className="flex items-center gap-2">
          {minus}
          <div className="min-w-[5ch] text-center">{valueZone}</div>
          {plus}
        </div>
      </div>
    )
  }

  if (layout === 'column') {
    return (
      <div className={`group flex min-w-0 flex-col items-center gap-2 ${disabled ? 'opacity-40' : ''}`}>
        <div className="type-label text-text-mid">{unit ? `${label} · ${unit}` : label}</div>
        {/* The chevrons hint that the number can be dragged; they light up while dragging */}
        <div className="flex w-full flex-col items-center text-text-low transition-colors group-has-[[data-dragging]]:text-text-hi">
          {draggable ? <Chevron up /> : null}
          {valueZone}
          {draggable ? <Chevron up={false} /> : null}
        </div>
        <div className="flex w-full gap-2">
          {minus}
          {plus}
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* One 0.4 per pixel: the disabled buttons dim themselves, label and value dim here */}
      <div className={`type-label mb-3 text-text-mid ${disabled ? 'opacity-40' : ''}`}>{label}</div>
      <div className="flex items-center justify-between gap-3">
        {minus}
        <div className={`flex min-w-0 items-baseline justify-center gap-2 ${disabled ? 'opacity-40' : ''}`}>
          {valueZone}
          {unit ? <span className="type-label text-text-mid">{unit}</span> : null}
        </div>
        {plus}
      </div>
    </div>
  )
}
