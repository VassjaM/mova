import { useEffect, useId, useRef, type ReactNode } from 'react'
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
  /** Swipe down to dismiss (touch and pen only). Default true. */
  drag?: boolean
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

  useEffect(() => {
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
  useEffect(() => {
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
        const panelHeight = panel.offsetHeight
        if (openVariant === 'instant') {
          // The browser already showed this state: appear at rest
          gsap.set(panel, { y: 0, opacity: 1 })
          gsap.set(fades, { opacity: 1 })
        } else if (reduced || openVariant === 'fade') {
          // Reduced: fade only, no travel
          gsap.set(panel, { y: 0 })
          if (!wasOpen) gsap.set([panel, ...fades], { opacity: 0 })
          gsap.to([panel, ...fades], { opacity: 1, duration: duration.fast, ease: ease.snappy })
        } else if (wasOpen) {
          // Reopened during the exit: continue from the current position
          gsap.to(panel, { y: 0, opacity: 1, duration: duration.slow, ease: ease.drawer })
          gsap.to(fades, { opacity: 1, duration: duration.slow, ease: ease.snappy })
        } else {
          gsap.fromTo(panel, { y: panelHeight, opacity: 1 }, { y: 0, duration: duration.slow, ease: ease.drawer })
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
          // Exit is faster than enter; starts from the current y
          gsap.to(panel, { y: panel.offsetHeight, duration: duration.exit, ease: ease.drawer, onComplete: () => finishRef.current() })
          gsap.to(fades, { opacity: 0, duration: duration.exit, ease: ease.drawer })
        }
      }
    },
    { dependencies: [open, reduced], scope: dialogRef, revertOnUpdate: false },
  )

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // A closing sheet is not touchable: nothing may interrupt the exit
      data-closing={open ? undefined : ''}
      // Esc: run our exit animation instead of the instant native close
      onCancel={(event) => {
        event.preventDefault()
        onClose('slide')
      }}
      onClose={() => {
        if (openRef.current) onClose('slide')
      }}
      className="m-0 h-full max-h-none w-full max-w-none overflow-clip bg-transparent data-[closing]:pointer-events-none p-0 text-text-hi backdrop:bg-transparent open:flex open:items-end"
    >
      <div ref={scrimRef} className="absolute inset-0 touch-none bg-scrim" onClick={() => onClose('slide')} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        // The extension hides the gap when a drag lifts the panel; the focus ring is not needed on a container
        className="relative mx-auto flex w-full max-w-[var(--column-max)] flex-col rounded-t-xl bg-surface-1 outline-none after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-surface-1 after:content-['']"
        style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 12px)' }}
      >
        <div ref={headerRef} className="shrink-0 touch-none">
          <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-text-low" aria-hidden="true" />
          <header className="flex items-center justify-between gap-3 py-1 pl-5 pr-2">
            <h2 id={titleId} className="type-title-m text-text-hi">
              {title}
            </h2>
            <Button variant="ghost" size="icon" aria-label="Close" icon={<CloseIcon />} onClick={() => onClose('slide')} />
          </header>
        </div>
        <div ref={bodyRef} className="pb-safe overflow-y-auto overscroll-contain px-5 pt-2">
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
