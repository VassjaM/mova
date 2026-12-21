import { useEffect, useRef, useState } from 'react'
import { useNavigationType } from 'react-router'
import { SheetShell, type SheetVariant } from '../components/SheetShell'
import { gsap, useGSAP } from '../lib/gsap'
import { useLayoutTier } from '../lib/layout'
import { duration, ease } from '../lib/motion'
import { lastPopVisual } from './historyTransition'
import { useShellInternals } from './ShellContext'
import { ChunkError } from './ChunkError'
import { loadSheet, matchSheet, readySheetComponent } from './sheets'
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
  // The first sheet of the session is a deep link (its navigation type is POP, too): normal slide
  const navType = useNavigationType()
  const [firstSheet, setFirstSheet] = useState(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const compact = useLayoutTier() === 'compact'

  // Remember the last match so the sheet can animate out
  if (match && kept?.key !== splat) {
    // In-app opens are PUSH (sheet swaps REPLACE): slide. Only a real POP (forward) maps the browser's animation
    const isPop = !firstSheet && navType === 'POP'
    setFirstSheet(false)
    setKept({ key: splat, match, openVariant: isPop ? popVariant() : 'slide' })
  }
  const shown = match ?? kept?.match ?? null
  const openVariant = kept?.openVariant ?? 'slide'
  const open = match !== null
  const present = shown !== null

  // A lazy sheet loads before it opens, so it never slides in empty (spec 10 §3.3 step 4)
  const [, rerender] = useState(0)
  const [failedId, setFailedId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const shownDef = shown?.def
  const Ready = shownDef ? readySheetComponent(shownDef) : undefined
  useEffect(() => {
    if (!shownDef || Ready) return
    let alive = true
    setFailedId(null)
    loadSheet(shownDef).then(
      () => alive && rerender((n) => n + 1),
      () => alive && setFailedId(shownDef.id),
    )
    return () => {
      alive = false
    }
  }, [shownDef, Ready, attempt])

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
  const failed = !Ready && failedId === shown.def.id
  // Still loading: nothing yet (prefetch after boot makes this rare); the sheet opens once it is here
  if (!Ready && !failed) return null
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
        {Ready ? <Ready tab={tab} params={params} /> : <ChunkError onRetry={() => setAttempt((n) => n + 1)} />}
      </div>
    </SheetShell>
  )
}
