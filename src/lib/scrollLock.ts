/**
 * Locks document scrolling while a sheet is present (spec 02 §6.7). `overflow: hidden` on the
 * root keeps scrollY exactly, so nothing has to be restored. Reference-counted: two sheets
 * (a route sheet and a /dev/ui demo) can never unlock each other.
 */
let locks = 0

export function lockDocumentScroll(): () => void {
  locks += 1
  document.documentElement.dataset.scrollLock = ''
  let released = false
  return () => {
    if (released) return
    released = true
    locks -= 1
    if (locks === 0) delete document.documentElement.dataset.scrollLock
  }
}
