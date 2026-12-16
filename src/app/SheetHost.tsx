import { useEffect, useRef, useState } from 'react'
import { SheetShell } from '../components/SheetShell'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease } from '../lib/motion'
import { useShellInternals } from './ShellContext'
import { matchSheet } from './sheets'
import type { TabId } from './tabs'

type Match = NonNullable<ReturnType<typeof matchSheet>>

/**
 * Turns the URL into an open sheet and keeps it mounted while its exit animation runs,
 * after the URL has already lost the sheet (spec 02 §6.3).
 */
export function SheetHost({ tab, splat }: { tab: TabId; splat: string }) {
  const { closeSheet, closeIntent, clearCloseIntent, triggerRef, setSheetPresent } = useShellInternals()
  const match = matchSheet(splat)
  const [kept, setKept] = useState<{ key: string; match: Match } | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  // Remember the last match so the sheet can animate out
  if (match && kept?.key !== splat) setKept({ key: splat, match })
  const shown = match ?? kept?.match ?? null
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
  // Back / edge swipe: the browser already animated, so fade instead of sliding twice
  const closeVariant = closeIntent ? 'slide' : 'fade'

  return (
    <SheetShell
      open={open}
      title={def.title(params)}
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
