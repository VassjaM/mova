import type { OpenSheetOptions, SheetOrigin } from '../app/ShellContext'

const NESTED = 'from'

/** The search of an origin that must itself come back with its own origin (detail -> edit -> detail keeps the detail's back button). */
export function nestOrigin(inner: SheetOrigin | null): string | undefined {
  return inner ? `?${NESTED}=${encodeURIComponent(JSON.stringify(inner))}` : undefined
}

/** Swaps to `origin`; an origin that carries a nested origin gets it back as its own `from`. */
export function openOrigin(openSheet: (id: SheetOrigin['sheet'], param?: string, options?: OpenSheetOptions) => void, origin: SheetOrigin): void {
  const raw = new URLSearchParams(origin.search).get(NESTED)
  if (!raw) return openSheet(origin.sheet, origin.param, { search: origin.search })
  try {
    const from = JSON.parse(raw) as SheetOrigin
    if (typeof from.sheet === 'string') return openSheet(origin.sheet, origin.param, { from })
  } catch {
    // a malformed value just opens the sheet without a back button
  }
  openSheet(origin.sheet, origin.param)
}
