import { useEffect, useRef, useState } from 'react'
import { useNavigationType } from 'react-router'
import { SheetShell, type SheetVariant } from '../components/SheetShell'
import { gsap, useGSAP } from '../lib/gsap'
import { useLayoutTier } from '../lib/layout'
import { duration, ease } from '../lib/motion'
import { lastPopVisual } from './historyTransition'
import { useShellInternals } from './ShellContext'
import { ChunkError } from './ChunkError'
import { loadSheet, matchSheet, readySheetComponent, type SheetComponent } from './sheets'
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
  const shownKey = match ? splat : (kept?.key ?? null)

  // A lazy sheet loads before it opens, so it never slides in empty (spec 10 §3.3 step 4)
  const [, rerender] = useState(0)
  const [failedId, setFailedId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const shownDef = shown?.def
  const Ready = shownDef ? readySheetComponent(shownDef) : undefined
  const failed = !!shownDef && !Ready && failedId === shownDef.id
  useEffect(() => {
    if (!shownDef || Ready) return
    let alive = true
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    setFailedId(null)
    loadSheet(shownDef).then(
      () => alive && rerender((n) => n + 1),
      () => alive && setFailedId(shownDef.id),
    )
    return () => {
      alive = false
    }
  }, [shownDef, Ready, attempt])

  // The last sheet that was on screen: during a swap to a sheet that is still loading it stays (no blink)
  const [lastReady, setLastReady] = useState<{ key: string; match: Match; Component: SheetComponent } | null>(null)
  if (shown && Ready && shownKey && (lastReady?.key !== shownKey || lastReady.Component !== Ready)) {
    setLastReady({ key: shownKey, match: shown, Component: Ready })
  }
  const holdPrevious = open && !Ready && !failed && lastReady !== null
  const view = Ready && shown && shownKey ? { key: shownKey, match: shown, Component: Ready } : failed && shown && shownKey ? { key: shownKey, match: shown, Component: undefined } : holdPrevious ? lastReady : null

  // Only something visible counts as a sheet: a loading sheet must not lock the pager (M4)
  const present = view !== null
  useEffect(() => {
    setSheetPresent(present)
  }, [present, setSheetPresent])

  // Sheet -> sheet swap inside the same panel: a quick fade-in, no stacking (spec 02 §6.1).
  // Keyed by the body that is really rendered, so a held sheet does not fade early.
  const viewKey = view?.key ?? null
  const previousKey = useRef<string | null>(null)
  useGSAP(
    () => {
      const content = contentRef.current
      const swapped = previousKey.current !== null && viewKey !== null && previousKey.current !== viewKey && open
      previousKey.current = open ? viewKey : null
      if (!content || !swapped) return
      gsap.fromTo(content, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
    },
    { dependencies: [viewKey, open], revertOnUpdate: false },
  )

  const handleExited = () => {
    clearCloseIntent()
    setKept(null)
    setLastReady(null)
    // Give focus back to what opened the sheet, else to the active panel's heading
    const trigger = triggerRef.current
    triggerRef.current = null
    const usable =
      trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected && !trigger.closest('[inert]')
    if (usable) trigger.focus({ preventScroll: true })
    else document.getElementById(`title-${tab}`)?.focus({ preventScroll: true })
  }

  // The URL lost a sheet that never appeared (back during loading): there is no exit to wait for, drop it
  const neverShown = shown !== null && !open && view === null
  useEffect(() => {
    if (!neverShown) return
    clearCloseIntent()
    // Cleanup for a sheet that never appeared; it belongs with the focus move and the shell call below, which cannot run during render.
    // oxlint-disable-next-line react/set-state-in-effect
    setKept(null)
    setLastReady(null)
    const trigger = triggerRef.current
    triggerRef.current = null
    if (trigger instanceof HTMLElement && trigger.isConnected && !trigger.closest('[inert]')) trigger.focus({ preventScroll: true })
  }, [neverShown, clearCloseIntent, triggerRef])

  if (!view) return null
  const { def, params } = view.match
  const Body = view.Component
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
        {Body ? <Body tab={tab} params={params} /> : <ChunkError onRetry={() => setAttempt((n) => n + 1)} />}
      </div>
    </SheetShell>
  )
}
