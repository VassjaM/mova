import { snapshotActive } from './scrollMemory'

/**
 * Did the browser already animate a history step? After Safari's edge swipe (and the macOS
 * trackpad swipe) the browser slid a snapshot of the page, so MOVA must not animate a sheet a
 * second time (spec 03 §2.2). The probe is installed before React renders, so its popstate
 * listener runs before React Router's.
 */
export type PopVisual = 'browser' | 'none' | 'unknown'

let lastVisual: PopVisual = 'unknown'
let popCount = 0

// hasUAVisualTransition is missing from some TS DOM libs
type PopEventWithVisual = PopStateEvent & { hasUAVisualTransition?: boolean }

export function installPopProbe(): void {
  window.addEventListener('popstate', (event) => {
    // Save the scroll position before React Router reacts and the pager swaps panels
    snapshotActive()
    popCount += 1
    if (!('hasUAVisualTransition' in event)) lastVisual = 'unknown'
    else lastVisual = (event as PopEventWithVisual).hasUAVisualTransition ? 'browser' : 'none'
  })
}

export function lastPopVisual(): PopVisual {
  return lastVisual
}

/** Increments on every popstate, so a UI change can tell a pop from an in-app push. */
export function getPopCount(): number {
  return popCount
}
