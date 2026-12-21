import { useRef } from 'react'
import { useGSAP } from '../../../lib/gsap'
import { buildEntrance } from './entrance'
import type { LayoutProps } from './types'

/**
 * Plays the slide's entrance once when it mounts (first view in this playthrough) and returns the
 * ref for the layout's root element. A revisited slide shows its final state and settles at once.
 */
export function useEntrance({ slide, theme, play, reduced, delay, registry, onSettled }: LayoutProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (!play) {
        onSettled()
        return
      }
      // Finishes by itself; the registry lets a navigation jump it to its end (spec 09 §8)
      buildEntrance(root, { slide, theme, reduced, delay, registry, onSettled })
    },
    { scope: rootRef, dependencies: [] },
  )
  return rootRef
}
