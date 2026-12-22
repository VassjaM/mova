import { useEffect, useRef, useState, type RefObject } from 'react'
import { buildCrewHop, buildScene, pickScene } from '../../animations/blobMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useGSAP } from '../../lib/gsap'
import { sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { createCrewPlay, toActive, type CrewPlayController } from './crewPlay'

/**
 * One crew play controller per Crew panel. Its tweens belong to the panel's GSAP scope, so unmount kills them.
 * Reduced motion or "Animated blobs" off: no blob runs, so no scene starts; the builders also return null then.
 */
export function useCrewPlay(scope: RefObject<HTMLElement | null>): CrewPlayController {
  const reduced = useReducedMotion()
  const prefs = usePrefs()
  const { contextSafe } = useGSAP({ scope })
  // Latest values for the controller, which outlives a render
  const live = useRef({ safe: contextSafe, still: reduced || !prefs.livingBlobs })
  useEffect(() => {
    live.current = { safe: contextSafe, still: reduced || !prefs.livingBlobs }
  })
  const [controller] = useState(() =>
    createCrewPlay({
      timing: sequence.blob.play,
      pickKind: pickScene,
      buildScene: (kind, a, b, axis, reactor) => live.current.safe(() => toActive(buildScene(kind, a, b, axis, live.current.still, reactor)))(),
      buildHop: (blobs) => live.current.safe(() => toActive(buildCrewHop(blobs, live.current.still)))(),
    }),
  )
  // Strict mode runs the effect twice: attach and detach are repeatable
  useEffect(() => {
    controller.attach()
    return () => controller.detach()
  }, [controller])
  return controller
}
