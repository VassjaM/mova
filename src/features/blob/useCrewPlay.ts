import { useEffect, useRef, useState, type RefObject } from 'react'
import { buildCrewHop } from '../../animations/blobMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useGSAP } from '../../lib/gsap'
import { usePrefs } from '../../lib/prefs'
import { createCrewPlay, type CrewPlayController } from './crewPlay'

/** One crew play controller per Crew panel. Its tweens belong to the panel's GSAP scope, so unmount kills them. */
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
      buildHop: (blobs) => live.current.safe(() => buildCrewHop(blobs, live.current.still))(),
    }),
  )
  useEffect(() => () => controller.detach(), [controller])
  return controller
}
