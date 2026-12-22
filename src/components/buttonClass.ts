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
