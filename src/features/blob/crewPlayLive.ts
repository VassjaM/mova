/**
 * The real crew play controller wired to the GSAP builders. Its own lazy chunk (crewPlay, blobMotion scenes and
 * the crew hop), loaded by useCrewPlay only after Crew has mounted with motion allowed, so the /today cold load never carries it.
 */
import { buildCrewHop, buildScene, pickScene } from '../../animations/blobMotion'
import { sequence } from '../../lib/motion'
import { createCrewPlay, toActive, type CrewPlayController } from './crewPlay'

/** `live()` returns the latest contextSafe wrapper and whether blobs are still (reduced motion or switch off). */
export function createLiveCrewPlay(live: () => { safe: <T extends () => unknown>(fn: T) => T; still: boolean }): CrewPlayController {
  return createCrewPlay({
    timing: sequence.blob.play,
    pickKind: pickScene,
    buildScene: (kind, a, b, axis, reactor) => live().safe(() => toActive(buildScene(kind, a, b, axis, live().still, reactor)))(),
    buildHop: (blobs) => live().safe(() => toActive(buildCrewHop(blobs, live().still)))(),
  })
}
