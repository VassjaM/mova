import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'l' | 'm' | 's' | 'icon' | 'icon-l'

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-ink hover:bg-primary-hover active:bg-primary-press',
  secondary: 'bg-surface-2 text-text-hi hover:bg-surface-3 active:bg-surface-3',
  ghost: 'bg-transparent text-text-hi hover:bg-surface-1 active:bg-surface-2',
  // Never a solid danger fill (spec 01 §3.2.4): tinted background + danger text
  danger: 'bg-danger-bg text-danger hover:bg-danger-bg-hover active:bg-danger-bg-hover',
}

// Small sizes extend their hit area to 48px with an invisible pseudo-element (§6.5)
const sizeClass: Record<ButtonSize, string> = {
  l: 'h-14 px-6 rounded-m',
  m: 'h-12 px-5 rounded-m',
  s: "relative h-10 px-4 rounded-s after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
  icon: 'size-12 rounded-full',
  'icon-l': 'size-14 rounded-full',
}

/** Class string of a button; ButtonLink reuses it so a link looks exactly like a Button. */
export function buttonClass(variant: ButtonVariant, size: ButtonSize): string {
  return [
    'pressable type-button inline-flex select-none whitespace-nowrap items-center justify-center gap-2',
    // Disabled: no hover or press color change (focus and the swallowed click stay for keyboard users)
    'aria-disabled:pointer-events-none',
    variantClass[variant],
    sizeClass[size],
  ].join(' ')
}

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Leading icon (20px). Icon-only buttons need an aria-label. */
  icon?: ReactNode
  loading?: boolean
  disabled?: boolean
  ref?: Ref<HTMLButtonElement>
}

function Spinner() {
  return (
    <svg
      className="spinner absolute"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="8" className="stroke-current opacity-25" strokeWidth="2" />
      <circle
        cx="10"
        cy="10"
        r="8"
        className="stroke-current"
        strokeWidth="2"
        strokeLinecap="round"
        pathLength="4"
        strokeDasharray="1 3"
      />
    </svg>
  )
}

export function Button({
  variant = 'primary',
  size = 'm',
  icon,
  loading = false,
  disabled = false,
  className = '',
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const inactive = disabled || loading

  // aria-disabled keeps the button focusable; the click is swallowed here instead
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (inactive) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  return (
    <button
      {...rest}
      type={type}
      onClick={handleClick}
      aria-disabled={inactive || undefined}
      aria-busy={loading || undefined}
      className={[buttonClass(variant, size), disabled ? 'opacity-40' : '', className].join(' ')}
    >
      {/* Label stays in the layout while loading so the width is locked */}
      <span className={`inline-flex items-center gap-2 ${loading ? 'opacity-0' : ''}`}>
        {icon ? <span className={`${size === 'icon-l' ? 'size-6' : 'size-5'} shrink-0 [&>svg]:size-full`}>{icon}</span> : null}
        {children}
      </span>
      {loading ? <Spinner /> : null}
    </button>
  )
}
