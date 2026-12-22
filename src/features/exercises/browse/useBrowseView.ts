import { useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../../lib/gsap'
import { duration, ease, sequence } from '../../../lib/motion'

/** Which list a browser shows: the home view or one list inside it. Held in component state, never in the URL (spec 13 §6.1.8). */
export type BrowseView = { kind: 'home' } | { kind: 'group'; key: string } | { kind: 'favourites' } | { kind: 'all' } | { kind: 'archived' }

export const HOME_VIEW: BrowseView = { kind: 'home' }
export const viewKeyOf = (view: BrowseView): string => (view.kind === 'group' ? `group:${view.key}` : view.kind)

/** Reads a view back from its key (the Exercises sheet gets it in the query string when it is re-opened from a detail). */
export function viewFromKey(key: string | null): BrowseView {
  if (key?.startsWith('group:')) return { kind: 'group', key: key.slice(6) }
  return key === 'favourites' || key === 'all' || key === 'archived' ? { kind: key } : HOME_VIEW
}

/**
 * View state of a browser with the V1 change (spec 13 §8): the outgoing view is gone at once, the
 * incoming one fades and shifts in (deeper from the right, back from the left). The scroll offset is
 * reset before the first frame; going back restores the home offset and focuses the opener.
 * Attach `viewportRef` to the one element that holds the view; `searching` keeps the offset while
 * search results replace the view.
 */
export function useBrowseView(initial: BrowseView = HOME_VIEW, searching = false) {
  const [view, setView] = useState<BrowseView>(initial)
  const viewportRef = useRef<HTMLDivElement>(null)
  const homeScroll = useRef(0)
  const openerId = useRef<string | null>(null)
  const direction = useRef<'deeper' | 'back' | null>(null)
  const stashed = useRef<number | null>(null)
  const reduced = useReducedMotion()
  const key = viewKeyOf(view)

  // The sheet body is the scroll container (SheetShell)
  const scroller = () => viewportRef.current?.closest<HTMLElement>('.sheet-body') ?? null

  const open = (next: BrowseView, openerKey?: string) => {
    if (view.kind === 'home') homeScroll.current = scroller()?.scrollTop ?? 0
    openerId.current = openerKey ?? null
    direction.current = 'deeper'
    setView(next)
  }
  // `focusKey` names the chip / box to focus afterwards (default: the one that opened the view); a click event is ignored
  const back = (focusKey?: unknown) => {
    if (typeof focusKey === 'string') openerId.current = focusKey
    direction.current = 'back'
    setView(HOME_VIEW)
  }

  const shownKey = useRef(key)
  useLayoutEffect(() => {
    if (shownKey.current === key) return // first render: nothing to move
    shownKey.current = key
    const el = viewportRef.current
    const sc = scroller()
    if (view.kind === 'home') {
      if (sc) sc.scrollTop = homeScroll.current
      if (openerId.current) el?.querySelector<HTMLElement>(`[data-browse-id="${CSS.escape(openerId.current)}"]`)?.focus({ preventScroll: true })
    } else {
      if (sc) sc.scrollTop = 0
      el?.querySelector<HTMLElement>('[data-browse-heading]')?.focus({ preventScroll: true })
    }
  }, [key, view.kind])

  // V1: opacity + x, `base` / snappy; reduced motion: opacity only, `fast`
  useGSAP(
    () => {
      const el = viewportRef.current
      const dir = direction.current
      direction.current = null
      if (!el || !dir) return
      const shift = reduced ? 0 : sequence.browse.shiftX
      gsap.fromTo(
        el,
        { opacity: 0, x: dir === 'deeper' ? shift : -shift },
        { opacity: 1, x: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'opacity,transform', overwrite: 'auto' },
      )
    },
    { dependencies: [key], revertOnUpdate: false },
  )

  // Search results replace the view: remember where it was and put it back when the field is cleared
  const stashScroll = () => {
    stashed.current = scroller()?.scrollTop ?? null
  }
  useLayoutEffect(() => {
    if (searching || stashed.current === null) return
    const sc = scroller()
    if (sc) sc.scrollTop = stashed.current
    stashed.current = null
  }, [searching])

  return { view, setView, open, back, viewportRef, stashScroll }
}
