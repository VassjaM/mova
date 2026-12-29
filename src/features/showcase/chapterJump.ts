/** Chapter jumps (spec 20 §14): scroll there and put the focus on the chapter's heading. */
import type { MouseEvent } from 'react'
import { prefersReducedMotion } from '../../lib/motion'

export const headingId = (chapterId: string): string => `${chapterId}-heading`

export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}

export function jumpToChapter(chapterId: string): void {
  document.getElementById(chapterId)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  document.getElementById(headingId(chapterId))?.focus({ preventScroll: true })
}

/** Click handler of an in-page link: a plain click jumps, a modified one stays with the browser. */
export function handleJump(event: MouseEvent, jump: () => void): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  // No history entry: back still leaves the showcase (e.g. to Settings)
  event.preventDefault()
  jump()
}
