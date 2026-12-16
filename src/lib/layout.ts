/**
 * Layout tiers (spec 03 §3). Layout itself is CSS only; JS reads the tier only for behaviour
 * (pager mode, sheet presentation, sheet drag, focus hand-over).
 * Keep the queries in sync with the @custom-variant lines in styles/index.css and the @media
 * blocks in styles/tokens.css. /dev/ui checks that they agree.
 */
import { useSyncExternalStore } from 'react'

export const LAYOUT_QUERY = {
  // min-height: a landscape phone (< 500px tall) must stay compact and keep its swipe paging
  medium: '(min-width: 768px) and (min-height: 500px)',
  expanded: '(min-width: 1280px) and (min-height: 500px)',
} as const

export type LayoutTier = 'compact' | 'medium' | 'expanded'

export function getLayoutTier(): LayoutTier {
  if (window.matchMedia(LAYOUT_QUERY.expanded).matches) return 'expanded'
  if (window.matchMedia(LAYOUT_QUERY.medium).matches) return 'medium'
  return 'compact'
}

function subscribe(onChange: () => void): () => void {
  const lists = [window.matchMedia(LAYOUT_QUERY.medium), window.matchMedia(LAYOUT_QUERY.expanded)]
  lists.forEach((list) => list.addEventListener('change', onChange))
  return () => lists.forEach((list) => list.removeEventListener('change', onChange))
}

/**
 * Reactive, like useReducedMotion. The matchMedia change fires inside the rendering steps and the
 * store update renders before paint, so CSS and JS tiers never disagree on screen.
 */
export function useLayoutTier(): LayoutTier {
  return useSyncExternalStore(subscribe, getLayoutTier, () => 'compact')
}
