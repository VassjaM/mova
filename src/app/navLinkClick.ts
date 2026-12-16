import type { MouseEvent } from 'react'
import type { Shell } from './ShellContext'
import type { TabId } from './tabs'

/** Click on a nav link, shared by the bottom bar and the side nav (spec 02 §5.1). */
export function navLinkClick(event: MouseEvent<HTMLAnchorElement>, id: TabId, shell: Shell): void {
  // Cmd/Ctrl-click and friends keep the browser's link behaviour
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  const byKeyboard = event.detail === 0
  if (id === shell.tab) shell.scrollToTop(id, byKeyboard)
  else shell.goToTab(id, byKeyboard ? 'key' : 'tap')
}
