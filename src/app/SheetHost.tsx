import { useEffect, useRef, useState } from 'react'
import { SheetShell, type SheetVariant } from '../components/SheetShell'
import { gsap, useGSAP } from '../lib/gsap'
import { useLayoutTier } from '../lib/layout'
import { duration, ease } from '../lib/motion'
import { getPopCount, lastPopVisual } from './historyTransition'
import { useShellInternals } from './ShellContext'
import { matchSheet } from './sheets'
import type { TabId } from './tabs'

type Match = NonNullable<ReturnType<typeof matchSheet>>

/** A history pop: the browser may already have animated it (spec 03 §2.2). */
function popVariant(): SheetVariant {
  const visual = lastPopVisual()
  return visual === 'browser' ? 'instant' : visual === 'none' ? 'slide' : 'fade'
}

/**
 * Turns the URL into an open sheet and keeps it mounted while its exit animation runs,
 * after the URL has already lost the sheet (spec 02 §6.3).
 */
export function SheetHost({ tab, splat }: { tab: TabId; splat: string }) {
  const { closeSheet, closeIntent, clearCloseIntent, triggerRef, setSheetPresent } = useShellInternals()
  const match = matchSheet(splat)
  const [kept, setKept] = useState<{ key: string; match: Match; openVariant: SheetVariant } | null>(null)
  // Pops already accounted for, and whether this is the first sheet of the session (a deep link = normal slide)
  const [seenPops, setSeenPops] = useState(getPopCount)
  const [firstSheet, setFirstSheet] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const compact = useLayoutTier() === 'compact'

  // Remember the last match so the sheet can animate out
  if (match && kept?.key !== splat) {
    // In-app opens are pushes (no popstate): slide. A pop (forward) maps the browser's own animation
    const isPop = !firstSheet && getPopCount() !== seenPops
    setFirstSheet(false)
    setSeenPops(getPopCount())
    setKept({ key: splat, match, openVariant: isPop ? popVariant() : 'slide' })
  }
  const shown = match ?? kept?.match ?? null
  const openVariant = kept?.openVariant ?? 'slide'
  const open = match !== null
  const present = shown !== null

  useEffect(() => {
    setSheetPresent(present)
  }, [present, setSheetPresent])

  // Sheet -> sheet swap inside the same panel: a quick fade-in, no stacking (spec 02 §6.1)
  const previousKey = useRef<string | null>(null)
  useGSAP(
    () => {
      const content = contentRef.current
      const swapped = previousKey.current !== null && previousKey.current !== splat && open
      previousKey.current = open ? splat : null
      if (!content || !swapped) return
      gsap.fromTo(content, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
    },
    { dependencies: [splat, open], revertOnUpdate: false },
  )

  const handleExited = () => {
    clearCloseIntent()
    setKept(null)
    // Give focus back to what opened the sheet, else to the active panel's heading
    const trigger = triggerRef.current
    triggerRef.current = null
    const usable =
      trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected && !trigger.closest('[inert]')
    if (usable) trigger.focus({ preventScroll: true })
    else document.getElementById(`title-${tab}`)?.focus({ preventScroll: true })
  }

  if (!shown) return null
  const { def, params } = shown
  // In-app close slides; back / edge swipe depends on whether the browser already animated
  const closeVariant = closeIntent ? 'slide' : popVariant()

  return (
    <SheetShell
      open={open}
      title={def.title(params)}
      presentation={compact ? 'bottom' : 'side'}
      drag={compact}
      openVariant={openVariant}
      closeVariant={closeVariant}
      onClose={(intent) => closeSheet(intent)}
      onExited={handleExited}
    >
      <div ref={contentRef}>
        <def.Component tab={tab} params={params} />
      </div>
    </SheetShell>
  )
}
