/**
 * Per-tab document scroll positions (spec 02 §3.3). The document scrolls and only the active
 * panel is in flow, so the position of each tab is remembered here and restored by the pager's
 * swap. Plain module values, no React state.
 */
import type { TabId } from './tabs'

const saved: Record<TabId, number> = { today: 0, crew: 0, me: 0 }
let active: TabId = 'today'

export function setActiveTab(tab: TabId): void {
  active = tab
}

/** Save the live position now: the scroll listener may lag a frame behind a commit. */
export function snapshotActive(): void {
  saved[active] = window.scrollY
}

/** 0 until the tab has been visited. */
export function getSaved(tab: TabId): number {
  return saved[tab]
}

export function setSaved(tab: TabId, y: number): void {
  saved[tab] = y
}

/** One passive scroll listener keeps the active tab current (status-bar taps, find, keyboard). */
export function startTracking(): () => void {
  const onScroll = () => {
    saved[active] = window.scrollY
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => window.removeEventListener('scroll', onScroll)
}
