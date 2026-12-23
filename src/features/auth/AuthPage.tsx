import { useEffect, type ReactNode, type Ref } from 'react'
import { Link } from 'react-router'
import { markAppReady } from '../../app/splash'
import { Button } from '../../components/Button'

/**
 * Shared layout of the pages outside the shell (spec 05 §9.0): brand top-left, content column
 * capped at --column-max, the form block pushed into the lower half (thumb zone).
 */
export function AuthPage({
  title,
  children,
  ref,
}: {
  /** Document title, e.g. "Log in" -> "Log in · MOVA". */
  title: string
  children: ReactNode
  ref?: Ref<HTMLElement>
}) {
  useEffect(() => {
    document.title = `${title} · MOVA`
    markAppReady()
  }, [title])

  return (
    <main
      ref={ref}
      className="px-safe pt-safe pb-safe mx-auto flex min-h-svh w-full max-w-[var(--column-max)] flex-col gap-[var(--section-gap)] medium:justify-center-safe"
    >
      {children}
    </main>
  )
}

/** Brand label and headline, the first entrance group. */
export function AuthHeading({
  id,
  children,
  headingRef,
  above,
}: {
  id?: string
  children: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
  /** Optional content above the brand label (inviter line, notice). */
  above?: ReactNode
}) {
  return (
    <div data-enter className="flex flex-col gap-4">
      {above}
      <p className="type-label text-text-mid">MOVA</p>
      <h1 id={id} ref={headingRef} tabIndex={-1} className="type-display-title text-text-hi outline-none">
        {children}
      </h1>
    </div>
  )
}

export function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  )
}

/** Password visibility toggle for TextField's trailing slot (instant icon swap, no animation). */
export function VisibilityToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
      icon={<EyeIcon off={visible} />}
      onClick={onToggle}
    />
  )
}

/** Underlined router link in the same style as TextAction. */
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} replace className="type-body-m inline-flex min-h-12 items-center text-text-mid underline underline-offset-4 hover:text-text-hi medium:transition-colors">
      {children}
    </Link>
  )
}

/** Underlined text link/button, 48px hit area (spec 05 §9.0). */
export function TextAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="type-body-m inline-flex min-h-12 items-center text-text-mid underline underline-offset-4 hover:text-text-hi medium:transition-colors"
    >
      {children}
    </button>
  )
}
