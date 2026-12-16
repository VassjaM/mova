import type { ReactNode } from 'react'

// Hand-drawn 24px line icons (spec 02 §5.3); the label next to them names the link
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-6"
    >
      {children}
    </svg>
  )
}

/** The goal-ring motif: a 3/4 ring with a center dot. */
export function TodayIcon() {
  return (
    <Icon>
      <path d="M12 4a8 8 0 1 1-8 8" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </Icon>
  )
}

/** Two heads and shoulders, one behind the other. */
export function CrewIcon() {
  return (
    <Icon>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />
      <path d="M18.5 14.5A6.5 6.5 0 0 1 21.5 20" />
    </Icon>
  )
}

/** One head and shoulders. */
export function MeIcon() {
  return (
    <Icon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20.5a8 8 0 0 1 16 0" />
    </Icon>
  )
}
