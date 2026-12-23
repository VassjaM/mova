import { useEffect, type RefObject } from 'react'
import { useLayoutTier } from './layout'

/**
 * A side column may stick while the page scrolls only if it fits in the window; a taller one would hide
 * its lower cards (spec 15 §4.5). Sets `data-sticky-fits` on the element (CSS does the sticking) and
 * writes the attribute directly, never through React state, so the panel does not re-render.
 *
 * Wide tiers only: on compact the hook sets nothing and observes nothing (R0). Re-checks when the column
 * changes size (upload card, Wrapped card, goal note) and when the window resizes. Flipping the attribute
 * is a layout correction and instant, like a tier change.
 */
export function useStickyFit(ref: RefObject<HTMLElement | null>): void {
  const wide = useLayoutTier() !== 'compact'

  useEffect(() => {
    const el = ref.current
    if (!wide || !el) return

    const check = () => {
      const style = getComputedStyle(document.documentElement)
      const pageTop = parseFloat(style.getPropertyValue('--page-top')) || 0
      // Space kept below a stuck column, so it never touches the window's bottom edge
      const bottomGap = parseFloat(style.getPropertyValue('--section-gap')) || 0
      const fits = el.offsetHeight + pageTop + bottomGap <= window.innerHeight
      if (fits) el.setAttribute('data-sticky-fits', '')
      else el.removeAttribute('data-sticky-fits')
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    window.addEventListener('resize', check)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', check)
      el.removeAttribute('data-sticky-fits')
    }
  }, [ref, wide])
}
