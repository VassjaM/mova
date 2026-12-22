/**
 * Resting face and "moments" (spec 16 §5.2, §6.2 BL12). A running blob whose data face is happy or wink does not hold it:
 * it rests on idle and shows the face as a short moment now and then. Pure scheduling, so it is unit-tested with
 * injected random and timers. Timing is uniform random and the same for every blob: it encodes nothing.
 * Imports are type-only so `node --test` can load this file.
 */
import type { Mood } from './mood.ts'

/** Seconds: a random wait inside `first` and `gap`, and how long a moment is held. */
export interface MomentTiming {
  first: readonly [number, number]
  gap: readonly [number, number]
  hold: number
}

/** Happy and wink come and go as moments. Sleepy stays held (lidded on purpose), wow is never a held mood. */
export const isMomentMood = (mood: Mood): boolean => mood === 'happy' || mood === 'wink'

/** The face a blob rests on when no moment, tap, cheer or play scene is showing. */
export const restingFace = (mood: Mood): Mood => (isMomentMood(mood) ? 'idle' : mood)

export interface MomentDeps {
  random?: () => number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
}

export interface Moment {
  /** Starts the cycle: first moment after `first`, then one every `gap`. Restarts from `first` if already running. */
  start: () => void
  /** Stops the timer and ends a moment that is showing. */
  stop: () => void
}

const wait = ([min, max]: readonly [number, number], random: () => number): number => (min + random() * (max - min)) * 1000

export function createMoment(
  timing: MomentTiming,
  onChange: (showing: boolean) => void,
  { random = Math.random, setTimer = (fn, ms) => window.setTimeout(fn, ms), clearTimer = (id) => window.clearTimeout(id as number) }: MomentDeps = {},
): Moment {
  let timer: unknown = null
  let showing = false
  const clear = () => {
    if (timer !== null) clearTimer(timer)
    timer = null
  }
  const set = (on: boolean) => {
    if (showing === on) return
    showing = on
    onChange(on)
  }
  const rest = (range: readonly [number, number]) => {
    timer = setTimer(() => {
      set(true)
      timer = setTimer(() => {
        set(false)
        rest(timing.gap)
      }, timing.hold * 1000)
    }, wait(range, random))
  }
  return {
    start() {
      clear()
      set(false)
      rest(timing.first)
    },
    stop() {
      clear()
      set(false)
    },
  }
}
