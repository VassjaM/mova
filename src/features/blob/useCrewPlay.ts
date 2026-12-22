import { useEffect, useRef, useState, type RefObject } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useGSAP } from '../../lib/gsap'
import { usePrefs } from '../../lib/prefs'
// Types only: the scheduler, the scene builders and the hop are a lazy chunk (crewPlayLive)
import type { CrewPlayController, PlayBlob } from './crewPlay'

/**
 * One crew play controller per Crew panel. This static part only keeps the registered blob handles and forwards
 * to the real controller once its chunk has loaded (after mount, never with reduced motion or the switch off).
 * Its tweens belong to the panel's GSAP scope, so unmount kills them.
 */
export function useCrewPlay(scope: RefObject<HTMLElement | null>): CrewPlayController {
  const reduced = useReducedMotion()
  const prefs = usePrefs()
  const still = reduced || !prefs.livingBlobs
  const { contextSafe } = useGSAP({ scope })
  // Latest values for the controller, which outlives a render
  const live = useRef({ safe: contextSafe, still })
  useEffect(() => {
    live.current = { safe: contextSafe, still }
  })

  const [proxy] = useState(() => {
    const blobs = new Map<PlayBlob, (() => void) | null>()
    let engine: CrewPlayController | null = null
    let loading: Promise<CrewPlayController> | null = null
    let attached = false
    const load = (): Promise<CrewPlayController> =>
      (loading ??= import('./crewPlayLive').then(({ createLiveCrewPlay }) => {
        engine = createLiveCrewPlay(() => live.current as never)
        for (const blob of blobs.keys()) blobs.set(blob, engine.register(blob))
        if (attached) engine.attach()
        return engine
      }))
    const controller: CrewPlayController = {
      register(blob) {
        blobs.set(blob, engine ? engine.register(blob) : null)
        return () => {
          blobs.get(blob)?.()
          blobs.delete(blob)
        }
      },
      changed: () => engine?.changed(),
      attach() {
        attached = true
        if (engine) engine.attach()
        else if (!live.current.still) void load()
      },
      hop() {
        if (live.current.still) return
        void load().then((e) => e.hop())
      },
      detach() {
        attached = false
        engine?.detach()
      },
    }
    return controller
  })
  // Strict mode runs the effect twice: attach and detach are repeatable
  useEffect(() => {
    proxy.attach()
    return () => proxy.detach()
  }, [proxy])
  // Motion was switched on while Crew is open: load now
  useEffect(() => {
    if (!still) proxy.attach()
  }, [still, proxy])
  return proxy
}
