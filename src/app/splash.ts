/**
 * Launch splash lifecycle (spec 04). The splash itself is plain HTML/CSS in index.html; this
 * module only decides when it leaves. It never waits for data, only for the first committed view.
 */
import { duration, prefersReducedMotion } from '../lib/motion'

const FONT_WAIT_MS = 300 // never wait longer than this for fonts
const FAST_PATH_MS = 250 // ready this soon after navigation start: short opacity-only fade
const FALLBACK_PAD_MS = 100 // transitionend safety net
const REPLAY_DELAY_MS = 800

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
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

/** Fade the splash out and remove it (spec 04 §5, §6). */
async function leave(splash: HTMLElement, allowFastPath: boolean): Promise<void> {
  // Bebas is preloaded and usually done; Jakarta may still be in flight. Bounded wait.
  await Promise.race([document.fonts.ready, sleep(FONT_WAIT_MS)])
  // The first view must really have been painted under the splash
  await twoFrames()

  const fast = allowFastPath && performance.now() <= FAST_PATH_MS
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

/** Called once the first view has committed. Idempotent (StrictMode runs effects twice). */
export function markAppReady(): void {
  if (started) return
  started = true
  const splash = document.getElementById('splash')
  if (!splash) {
    resolveLeaving()
    return
  }
  void leave(splash, true)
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
  void sleep(REPLAY_DELAY_MS).then(() => leave(splash, false))
}
