import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useReducedMotion } from '../animations/useReducedMotion'
import { gsap, useGSAP } from '../lib/gsap'
import { duration, ease } from '../lib/motion'
import { Button } from './Button'

export interface SheetShellProps {
  open: boolean
  /** Called for every close request (button, Esc, scrim). The parent sets `open` to false. */
  onClose: () => void
  title: string
  children: ReactNode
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
 * Open/close by button only in phase 1; drag-to-dismiss is phase 2 (spec 01 §8.3).
 */
export function SheetShell({ open, onClose, title, children }: SheetShellProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const grainRef = useRef<HTMLDivElement>(null)
  const openRef = useRef(open)
  const titleId = useId()
  const reduced = useReducedMotion()

  useEffect(() => {
    openRef.current = open
  }, [open])

  useGSAP(
    () => {
      const dialog = dialogRef.current
      const panel = panelRef.current
      const scrim = scrimRef.current
      const grain = grainRef.current
      if (!dialog || !panel || !scrim || !grain) return
      // The sheet's grain fades together with the scrim, so the texture never pops

      if (open) {
        if (!dialog.open) dialog.showModal()
        gsap.killTweensOf([panel, scrim, grain])
        if (reduced) {
          // Reduced: fade only, no travel
          gsap.fromTo(
            [panel, scrim, grain],
            { opacity: 0, yPercent: 0 },
            { opacity: 1, duration: duration.fast, ease: ease.snappy },
          )
        } else {
          gsap.fromTo(
            panel,
            { yPercent: 100, opacity: 1 },
            { yPercent: 0, duration: duration.slow, ease: ease.drawer },
          )
          gsap.fromTo(
            [scrim, grain],
            { opacity: 0 },
            { opacity: 1, duration: duration.slow, ease: ease.snappy },
          )
        }
      } else if (dialog.open) {
        gsap.killTweensOf([panel, scrim, grain])
        const finish = () => {
          // A quick reopen during the exit must not be closed afterwards
          if (!openRef.current) dialog.close()
        }
        if (reduced) {
          gsap.to([panel, scrim, grain], { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: finish })
        } else {
          // Exit is faster than enter
          gsap.to(panel, { yPercent: 100, duration: duration.exit, ease: ease.drawer, onComplete: finish })
          gsap.to([scrim, grain], { opacity: 0, duration: duration.exit, ease: ease.drawer })
        }
      }
    },
    { dependencies: [open, reduced], scope: dialogRef, revertOnUpdate: false },
  )

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // Esc: run our exit animation instead of the instant native close
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (openRef.current) onClose()
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-text-hi backdrop:bg-transparent open:flex open:items-end"
    >
      <div ref={scrimRef} className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="relative mx-auto flex w-full max-w-[var(--column-max)] flex-col rounded-t-xl bg-surface-1"
        style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 12px)' }}
      >
        <div className="mx-auto mt-2 h-[5px] w-9 shrink-0 rounded-full bg-text-low" aria-hidden="true" />
        <header className="flex shrink-0 items-center justify-between gap-3 py-1 pl-5 pr-2">
          <h2 id={titleId} className="type-title-m text-text-hi">
            {title}
          </h2>
          <Button variant="ghost" size="icon" aria-label="Close" icon={<CloseIcon />} onClick={onClose} />
        </header>
        <div className="pb-safe overflow-y-auto overscroll-contain px-5 pt-2">{children}</div>
      </div>
      {/* The top layer sits above the page grain, so the sheet carries its own */}
      <div ref={grainRef} className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="grain" />
      </div>
    </dialog>
  )
}
