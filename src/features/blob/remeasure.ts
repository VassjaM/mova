/**
 * Rate limit for re-measuring the eye-follow drivers (spec 15 §5.12 G2). Pure and dependency-free, so it
 * loads under node's test runner; `blobGaze.ts` feeds it pointer moves.
 *
 * The first poke after a quiet spell runs at once. Pokes inside the interval do not run, they book ONE
 * trailing run at the end of the interval, so the last measurement after a slide-in or a layout jump is
 * taken once the layout has settled. No poke, no run: a still pointer never costs a measurement.
 */
export interface RemeasureGate {
  poke: () => void
  /** Drops a booked trailing run (the last driver stopped). */
  cancel: () => void
}

export interface GateClock {
  now: () => number
  setTimer: (fn: () => void, ms: number) => unknown
  clearTimer: (id: unknown) => void
}

const realClock: GateClock = {
  now: () => performance.now(),
  setTimer: (fn, ms) => window.setTimeout(fn, ms),
  clearTimer: (id) => window.clearTimeout(id as number),
}

export function createRemeasureGate(run: () => void, intervalMs: number, clock: GateClock = realClock): RemeasureGate {
  let last = -Infinity
  let timer: unknown = null

  const fire = () => {
    timer = null
    last = clock.now()
    run()
  }

  return {
    poke() {
      if (timer !== null) return // a trailing run is already booked
      const wait = last + intervalMs - clock.now()
      if (wait <= 0) fire()
      else timer = clock.setTimer(fire, wait)
    },
    cancel() {
      if (timer !== null) clock.clearTimer(timer)
      timer = null
    },
  }
}
