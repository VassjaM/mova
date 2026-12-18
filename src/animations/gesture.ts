/**
 * Gesture thresholds and geometry shared by the pager, sheets and (later) the Focus Flow
 * (spec 02 §12.3). These are not design tokens, but they live in one module so they stay in sync.
 */
export const EDGE_ZONE = 24 // px, iOS Safari back/forward edge swipe
export const AXIS_LOCK_PX = 10 // px before the axis is decided
export const AXIS_MAX_ANGLE_DEG = 30 // max angle from horizontal for a pager swipe
export const COMMIT_RATIO = 0.25 // of panel width / sheet height
export const FLICK_VELOCITY = 400 // px/s
export const RUBBER_BAND_C = 0.55
export const SHEET_OVERDRAG = 64 // px, rubber-band dimension for lifting a sheet
export const CLICK_SUPPRESS_MS = 400
export const VELOCITY_WINDOW_MS = 100
// = 0.72 / 0.32 from bezier.drawer; update together
export const DRAWER_INITIAL_SLOPE = 2.25

export function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max)
}

/** iOS-style resistance: moves less and less the further you pull. Returns the damped offset in px. */
export function rubberBand(overshoot: number, dimension: number, c = RUBBER_BAND_C): number {
  const sign = Math.sign(overshoot)
  const d = Math.abs(overshoot)
  return sign * (1 - 1 / ((d * c) / dimension + 1)) * dimension
}

/**
 * The drawer curve starts at 2.25x its average speed. Choosing the duration so that this initial
 * speed equals the finger's release speed makes the hand-off seamless (no jolt, no drag).
 */
export function settleDuration(remainingPx: number, velocityPxPerS: number, min: number, max: number): number {
  const v = Math.abs(velocityPxPerS)
  if (v < 1) return max
  return clamp((DRAWER_INITIAL_SLOPE * Math.abs(remainingPx)) / v, min, max)
}

export interface VelocityTracker {
  add(pos: number, timeMs: number): void
  /** px/s over the VELOCITY_WINDOW_MS before `nowMs`; 0 when the finger rested (fewer than 2 samples). */
  velocity(nowMs: number): number
  reset(): void
}

export function createVelocityTracker(): VelocityTracker {
  let samples: { pos: number; t: number }[] = []
  return {
    add(pos, timeMs) {
      samples.push({ pos, t: timeMs })
      // Keep only the recent window
      samples = samples.filter((s) => timeMs - s.t <= VELOCITY_WINDOW_MS)
    },
    velocity(nowMs) {
      // iOS sends no move events while the finger rests, so old samples must age out here
      const recent = samples.filter((s) => nowMs - s.t <= VELOCITY_WINDOW_MS)
      if (recent.length < 2) return 0
      const first = recent[0]
      const last = recent[recent.length - 1]
      const dt = last.t - first.t
      return dt > 0 ? ((last.pos - first.pos) / dt) * 1000 : 0
    },
    reset() {
      samples = []
    },
  }
}

// Focus Flow (spec 06 §5)
export const NUMBER_DRAG_STEP_PX = 12 // px of vertical drag per stepper step
export const STRIP_COMMIT_PX = 48 // px the strip handle must be lifted to open the overview
export const STRIP_OVERDRAG = 64 // px, rubber-band dimension of the strip lift
export const AUTO_REPEAT_DELAY_MS = 400 // hold - / + this long before it repeats
export const AUTO_REPEAT_INTERVAL_MS = 80
export const TAP_MAX_MS = 500 // a press shorter than this without movement is a tap
