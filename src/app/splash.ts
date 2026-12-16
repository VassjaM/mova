/**
 * Launch splash lifecycle (spec 04). The splash itself is plain HTML/CSS in index.html; this
 * module only decides when it leaves. It never waits for data, only for the first committed view.
 */
import { duration, prefersReducedMotion } from '../lib/motion'

const FONT_WAIT_MS = 300 // never wait longer than this for fonts
// The wordmark fades in after this delay, so a fast load never shows it. Mirrored in the
// `.splash-word` animation-delay in index.html (keep both in sync)
export const SPLASH_DELAY_MS = 350
const TIMINGS_KEY = 'mova.splashTimings'
const TIMINGS_KEEP = 10
const FALLBACK_PAD_MS = 100 // transitionend safety net
const REPLAY_DELAY_MS = 800 // longer than the word's delay + fade, so a replay shows the normal exit

let started = false
let resolveLeaving: () => void = () => {}
let leaving = new Promise<void>((resolve) => {
  resolveLeaving = resolve
})

// Pristine copies, so /dev/ui can replay the splash after it has been removed
const splashClone = document.getElementById('splash')?.cloneNode(true) as HTMLElement | undefined
const styleClone = document.getElementById('splash-css')?.cloneNode(true) as HTMLElement | undefined

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const twoFrames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

/** Fade the splash out and remove it (spec 04 §5, §6). */
async function leave(splash: HTMLElement): Promise<void> {
  // Bebas is preloaded and usually done; Jakarta may still be in flight. Bounded wait.
  await Promise.race([document.fonts.ready, sleep(FONT_WAIT_MS)])
  // The first view must really have been painted under the splash
  await twoFrames()

  // Fast path: the word is not visible yet. The real animated opacity is exact however the CSS
  // delay lines up with navigation start. data-fast also cancels the word's pending fade-in.
  const word = splash.querySelector<HTMLElement>('.splash-word')
  const fast = !word || getComputedStyle(word).opacity === '0'
  if (fast) splash.dataset.fast = ''
  splash.dataset.leaving = ''
  resolveLeaving()

  const shortFade = fast || prefersReducedMotion()
  const fadeMs = (shortFade ? duration.fast : duration.exit) * 1000
  let removed = false
  const remove = () => {
    if (removed) return
    removed = true
    splash.remove()
    document.getElementById('splash-css')?.remove()
  }
  splash.addEventListener('transitionend', (event) => {
    if (event.target === splash && event.propertyName === 'opacity') remove()
  })
  setTimeout(remove, fadeMs + FALLBACK_PAD_MS)
}

export interface SplashTiming {
  ms: number
  nav: string
}

/** Device-local timings, so the delay can be tuned from /dev/ui. Never throws. */
export function readSplashTimings(): SplashTiming[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(TIMINGS_KEY) ?? '[]')
    return Array.isArray(raw) ? (raw as SplashTiming[]) : []
  } catch {
    return []
  }
}

export function clearSplashTimings(): void {
  try {
    localStorage.removeItem(TIMINGS_KEY)
  } catch {
    // Storage unavailable: nothing to clear
  }
}

function recordSplashTiming(): void {
  try {
    const nav = (
      performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    )?.type
    const entry: SplashTiming = {
      ms: Math.round(performance.now()),
      nav: nav ?? 'unknown',
    }
    localStorage.setItem(
      TIMINGS_KEY,
      JSON.stringify([...readSplashTimings(), entry].slice(-TIMINGS_KEEP)),
    )
  } catch {
    // Storage must never affect the splash
  }
}

/** Called once the first view has committed. Idempotent (StrictMode runs effects twice). */
export function markAppReady(): void {
  if (started) return
  started = true
  const splash = document.getElementById('splash')
  if (!splash) {
    resolveLeaving()
    return
  }
  recordSplashTiming()
  void leave(splash)
}

/** Resolves when the fade starts, or immediately when there is no splash (bfcache, after removal). */
export function whenSplashLeaving(): Promise<void> {
  return document.getElementById('splash') ? leaving : Promise.resolve()
}

/** /dev/ui only: put the splash back and run the exit again, to review the fade on a device. */
export function replaySplash(): void {
  if (!splashClone || !styleClone || document.getElementById('splash')) return
  const splash = splashClone.cloneNode(true) as HTMLElement
  // The copy may have been taken while a failure message was showing: start clean
  splash.querySelector<HTMLElement>('.splash-fail')!.hidden = true
  splash.setAttribute('aria-hidden', 'true')
  document.head.append(styleClone.cloneNode(true))
  document.body.prepend(splash)
  leaving = new Promise<void>((resolve) => {
    resolveLeaving = resolve
  })
  void sleep(REPLAY_DELAY_MS).then(() => leave(splash))
}
