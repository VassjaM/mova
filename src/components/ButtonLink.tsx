import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass'

/** Router link that looks like a Button. Pushes history (no replace), so back returns here. */
export function ButtonLink({
  to,
  variant = 'primary',
  size = 'l',
  className = '',
  children,
}: {
  to: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children: ReactNode
}) {
  return (
    <Link to={to} className={`${buttonClass(variant, size)} ${className}`}>
      {children}
    </Link>
  )
}
