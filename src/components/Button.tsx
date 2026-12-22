import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass'

export type { ButtonSize, ButtonVariant }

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
