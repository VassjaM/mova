import { createContext, useContext, type RefObject } from 'react'
import type { SheetDef } from './sheets'
import type { TabId } from './tabs'

export type NavSource = 'swipe' | 'tap' | 'key' | 'pop' | 'initial'
export type CloseIntent = 'slide' | 'drag'

export interface SheetOrigin {
  sheet: SheetDef['id']
  param?: string
  /** Query string of the origin, e.g. '?m=2026-12' (calendar month). */
  search?: string
}

export interface OpenSheetOptions {
  from?: SheetOrigin
  /** Query string of the target, e.g. '?m=2026-12'. */
  search?: string
}

export interface Shell {
  tab: TabId
  index: 0 | 1 | 2
  goToTab(tab: TabId, source: Exclude<NavSource, 'pop' | 'initial'>): void
  /** Opens a sheet; from inside a sheet it swaps (spec 02 §6.1). `from` makes the target show a back button. */
  openSheet(id: SheetDef['id'], param?: string, options?: OpenSheetOptions): void
  closeSheet(intent?: CloseIntent): void
  /** True from open until the exit animation has finished. */
  sheetOpen: boolean
  scrollToTop(tab: TabId, instant?: boolean): void
}

/** In-memory state the shell parts share; none of it survives a reload (spec 02 §2.3). */
export interface ShellInternals extends Shell {
  /** Who caused the last tab change; consumed by the pager. */
  navSourceRef: RefObject<NavSource>
  /** Set by closeSheet, read by SheetHost to pick the close animation (null for back / edge swipe). */
  closeIntent: CloseIntent | null
  clearCloseIntent(): void
  /** Element that opened the sheet, for focus restore. */
  triggerRef: RefObject<Element | null>
  /** SheetHost reports whether a sheet is mounted (open or still exiting). */
  setSheetPresent(present: boolean): void
}

export const ShellContext = createContext<ShellInternals | null>(null)

export function useShellInternals(): ShellInternals {
  const value = useContext(ShellContext)
  if (!value) throw new Error('useShell must be used inside <AppShell>')
  return value
}

export function useShell(): Shell {
  return useShellInternals()
}

/** True while that panel is the committed tab (later content can pause work while off-screen). */
export function usePanelActive(tab: TabId): boolean {
  return useShell().tab === tab
}
