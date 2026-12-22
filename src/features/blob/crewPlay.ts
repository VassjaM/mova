/**
 * Crew blobs as a group (spec 16 §6.3, §6.2 BL8). PRIVACY GUARD: this file receives only blob handles
 * (an element, a pose setter, "am I running") and an opaque list key. It never sees rows, names, tags,
 * sharing flags or moods, and imports no crew types. Keep it that way.
 */
import { buildCrewHop, type BlobHandle, type Scene } from '../../animations/blobMotion'

/** What a crew blob hands over. `list` is an opaque key: blobs are neighbours only inside the same list. */
export interface PlayBlob extends BlobHandle {
  list: string
  isRunning: () => boolean
}

/** What a blob sees of the group: register itself and report when its running state changed. */
export interface CrewPlay {
  register: (blob: PlayBlob) => () => void
  changed: () => void
}

export interface CrewPlayController extends CrewPlay {
  /** BL8: every running blob hops once, in DOM order. */
  hop: () => void
  /** Stops everything and removes listeners (unmount). */
  detach: () => void
}

export interface CrewPlayDeps {
  /** Builds the BL8 hop; wrapped by the caller so it dies with the component. */
  buildHop?: (blobs: readonly BlobHandle[]) => Scene | null
  /** DOM order of two blobs. */
  compare?: (a: BlobHandle, b: BlobHandle) => number
}

const domOrder = (a: BlobHandle, b: BlobHandle): number => (a.body.compareDocumentPosition(b.body) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)

export function createCrewPlay({ buildHop = (blobs) => buildCrewHop(blobs, false), compare = domOrder }: CrewPlayDeps = {}): CrewPlayController {
  const blobs = new Set<PlayBlob>()
  let hopScene: Scene | null = null
  const stopHop = () => {
    hopScene?.cancel()
    hopScene = null
  }
  return {
    register(blob) {
      blobs.add(blob)
      return () => void blobs.delete(blob)
    },
    changed() {},
    hop() {
      stopHop()
      const running = [...blobs].filter((b) => b.isRunning()).sort(compare)
      const scene = buildHop(running)
      hopScene = scene
      scene?.timeline.eventCallback('onComplete', () => {
        if (hopScene === scene) hopScene = null
      })
    },
    detach: stopHop,
  }
}
