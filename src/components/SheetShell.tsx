import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { useSheetDrag } from '../animations/useSheetDrag'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease } from '../lib/motion'
import { lockDocumentScroll } from '../lib/scrollLock'
import { Button } from './Button'

export type SheetVariant = 'slide' | 'fade' | 'instant'

export interface SheetShellProps {
  open: boolean
  /** Called for every close request (button, Esc, scrim, drag). The parent sets `open` to false. */
  onClose: (intent: 'slide' | 'drag') => void
  title: string
  children: ReactNode
  /** After the close animation has finished and the dialog is closed. */
  onExited?: () => void
  /** How the sheet appears: `instant` when the browser already animated the history step (spec 03 §2.2). */
  openVariant?: SheetVariant
  /** How the sheet leaves. Default `slide`. */
  closeVariant?: SheetVariant
  /** Bottom sheet on phones, side sheet on wide screens (spec 03 §8). Default `bottom`. */
  presentation?: 'bottom' | 'side'
  /** Swipe down to dismiss (touch and pen only). Default true. */
  drag?: boolean
}

/** Distance that fully clears the screen edge: the panel's own height (bottom) or its way to the right edge (side). */
function travelOf(panel: HTMLElement, presentation: 'bottom' | 'side'): number {
  if (presentation === 'bottom') return panel.offsetHeight
  return window.innerWidth - panel.getBoundingClientRect().left + Number(gsap.getProperty(panel, 'x'))
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

/**
 * Visual bottom sheet on a native <dialog> (focus trap, inert background and Esc come for free).
 * All movement uses `y` in px, so a close that starts from a dragged position cannot overshoot
 * (spec 02 §6.4).
 */
export function SheetShell({
  open,
  onClose,
  title,
  children,
  onExited,
  openVariant = 'slide',
  closeVariant = 'slide',
  presentation = 'bottom',
  drag = true,
}: SheetShellProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const grainRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const openRef = useRef(open)
  // True while a drag-dismiss tween runs: the close effect must continue it, not restart
  const dismissingRef = useRef(false)
  // Document scroll lock while the dialog is present, exit animation included (spec 02 §6.7)
  const unlockRef = useRef<(() => void) | null>(null)
  const titleId = useId()
  const reduced = useReducedMotion()
  // All movement is px on one axis: y for bottom, x for side (spec 03 §8.3)
  const axis = presentation === 'side' ? 'x' : 'y'

  // Layout effect, declared before useGSAP: an instant close reads openRef in the same commit
  useLayoutEffect(() => {
    openRef.current = open
  }, [open])

  // Common end of every exit: close the dialog unless the sheet was reopened meanwhile
  const finish = () => {
    dismissingRef.current = false
    if (openRef.current) return
    dialogRef.current?.close()
    unlockRef.current?.()
    unlockRef.current = null
    onExited?.()
  }
  const finishRef = useRef(finish)
  useLayoutEffect(() => {
    finishRef.current = finish
  })
  // Never leave the page locked if the sheet unmounts mid-exit
  useEffect(
    () => () => {
      unlockRef.current?.()
      unlockRef.current = null
    },
    [],
  )

  useSheetDrag({
    panelRef,
    scrimRef,
    grainRef,
    headerRef,
    bodyRef,
    enabled: drag,
    open,
    reduced,
    onDismiss: () => {
      dismissingRef.current = true
      onClose('drag')
    },
    onDismissed: () => finishRef.current(),
  })

  useGSAP(
    () => {
      const dialog = dialogRef.current
      const panel = panelRef.current
      const scrim = scrimRef.current
      const grain = grainRef.current
      if (!dialog || !panel || !scrim || !grain) return
      // Current before anything below can call finish synchronously (instant close)
      openRef.current = open
      finishRef.current = finish
      // The sheet's grain fades together with the scrim, so the texture never pops
      const fades = [scrim, grain]

      // Dev only: StrictMode reverts the context and re-runs this effect, so it takes the
      // "reopened during exit" branch and the open slide is skipped in `npm run dev`.
      // Staging and production animate normally. Do not tune the open animation from dev.
      if (open) {
        dismissingRef.current = false
        const wasOpen = dialog.open
        if (!wasOpen) dialog.showModal()
        unlockRef.current ??= lockDocumentScroll()
        panel.focus({ preventScroll: true })
        gsap.killTweensOf([panel, ...fades])
        const travel = travelOf(panel, presentation)
        if (openVariant === 'instant') {
          // The browser already showed this state: appear at rest
          gsap.set(panel, { x: 0, y: 0, opacity: 1 })
          gsap.set(fades, { opacity: 1 })
        } else if (reduced || openVariant === 'fade') {
          // Reduced: fade only, no travel
          gsap.set(panel, { x: 0, y: 0 })
          if (!wasOpen) gsap.set([panel, ...fades], { opacity: 0 })
          gsap.to([panel, ...fades], { opacity: 1, duration: duration.fast, ease: ease.snappy })
        } else if (wasOpen) {
          // Reopened during the exit: continue from the current position
          gsap.to(panel, { [axis]: 0, opacity: 1, duration: duration.slow, ease: ease.drawer })
          gsap.to(fades, { opacity: 1, duration: duration.slow, ease: ease.snappy })
        } else {
          gsap.set(panel, { x: 0, y: 0 })
          gsap.fromTo(panel, { [axis]: travel, opacity: 1 }, { [axis]: 0, duration: duration.slow, ease: ease.drawer })
          gsap.fromTo(fades, { opacity: 0 }, { opacity: 1, duration: duration.slow, ease: ease.snappy })
        }
      } else if (dialog.open) {
        if (dismissingRef.current) return // the drag's own tween finishes the exit
        gsap.killTweensOf([panel, ...fades])
        if (closeVariant === 'instant') {
          finishRef.current()
        } else if (reduced || closeVariant === 'fade') {
          gsap.to([panel, ...fades], { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => finishRef.current() })
        } else {
          // Exit is faster than enter; starts from the current position
          gsap.to(panel, { [axis]: travelOf(panel, presentation), duration: duration.exit, ease: ease.drawer, onComplete: () => finishRef.current() })
          gsap.to(fades, { opacity: 0, duration: duration.exit, ease: ease.drawer })
        }
      }
    },
    { dependencies: [open, reduced], scope: dialogRef, revertOnUpdate: false },
  )

  // Presentation change (resize across tiers): same dialog, new layout, no animation (spec 03 §12)
  const presentationRef = useRef(presentation)
  useGSAP(
    () => {
      const dialog = dialogRef.current
      const panel = panelRef.current
      const scrim = scrimRef.current
      const grain = grainRef.current
      if (presentationRef.current === presentation) return
      presentationRef.current = presentation
      if (!dialog?.open || !panel || !scrim || !grain) return
      gsap.killTweensOf([panel, scrim, grain])
      // Closing: finish now (focus restore runs as usual). Otherwise show the open rest state
      if (!openRef.current) {
        finishRef.current()
        return
      }
      gsap.set(panel, { x: 0, y: 0, opacity: 1 })
      gsap.set([scrim, grain], { opacity: 1 })
    },
    { dependencies: [presentation], revertOnUpdate: false },
  )

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // A closing sheet is not touchable: nothing may interrupt the exit
      data-closing={open ? undefined : ''}
      data-presentation={presentation}
      // Esc: run our exit animation instead of the instant native close
      onCancel={(event) => {
        event.preventDefault()
        onClose('slide')
      }}
      onClose={() => {
        if (openRef.current) onClose('slide')
      }}
      className="sheet-dialog m-0 h-full max-h-none w-full max-w-none overflow-clip bg-transparent p-0 text-text-hi backdrop:bg-transparent data-[closing]:pointer-events-none"
    >
      <div ref={scrimRef} className="absolute inset-0 touch-none bg-scrim" onClick={() => onClose('slide')} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        // The extension hides the gap when a drag lifts the panel; the focus ring is not needed on a container
        className="sheet-panel relative flex flex-col bg-surface-1 outline-none"
      >
        <div ref={headerRef} className="shrink-0 touch-none">
          <div className="sheet-grabber mx-auto mt-2 h-[5px] w-9 rounded-full bg-text-low" aria-hidden="true" />
          <header className="flex items-center justify-between gap-3 py-1 pl-5 pr-2">
            <h2 id={titleId} className="type-title-m text-text-hi">
              {title}
            </h2>
            <Button variant="ghost" size="icon" aria-label="Close" icon={<CloseIcon />} onClick={() => onClose('slide')} />
          </header>
        </div>
        <div ref={bodyRef} className="sheet-body pb-safe overflow-x-hidden overflow-y-auto overscroll-contain px-(--page-x) pt-2">
          {children}
        </div>
      </div>
      {/* The top layer sits above the page grain, so the sheet carries its own */}
      <div ref={grainRef} className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="grain" />
      </div>
    </dialog>
  )
}
