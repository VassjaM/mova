import type { ReactNode } from 'react'
import { sequence } from '../lib/motion'
import { useFlash } from '../lib/useFlash'
import { Button, type ButtonSize, type ButtonVariant } from './Button'
import { MorphLabel } from './MorphLabel'

export interface ArmedButtonProps {
  label: string
  /** Shown for a few seconds after the first tap, e.g. "TAP AGAIN TO DELETE". */
  armedLabel: string
  /** Fires on the second tap. */
  onConfirm: () => void
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  className?: string
  loading?: boolean
  disabled?: boolean
  /** Accessible name when the visible label alone is ambiguous (several rows). */
  ariaLabel?: string
}

/** Two-tap destructive action (spec 05 A8): the label morphs and stays armed for `revokeArm` seconds. */
export function ArmedButton({ label, armedLabel, onConfirm, variant = 'danger', size = 's', icon, className, loading, disabled, ariaLabel }: ArmedButtonProps) {
  const [armed, arm, disarm] = useFlash(sequence.auth.revokeArm)
  return (
    <>
      <Button
        variant={variant}
        size={size}
        icon={icon}
        className={className}
        loading={loading}
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => {
          if (armed) {
            // Disarm at once: a third tap must not fire twice
            disarm()
            onConfirm()
          } else arm()
        }}
      >
        <MorphLabel active={armed} idle={label} done={armedLabel} />
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {armed ? armedLabel.toLowerCase() : ''}
      </span>
    </>
  )
}
