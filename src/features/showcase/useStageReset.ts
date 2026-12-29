import { type RefObject } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease } from '../../lib/motion'

/** SC4: the stage body fades out, starts over and fades back in; instant with reduced motion. */
export function useStageReset(body: RefObject<HTMLElement | null>, restart: () => void): () => void {
  const reduced = useReducedMotion()
  const { contextSafe } = useGSAP({ scope: body })

  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in the click handler
  return contextSafe(() => {
    const el = body.current
    if (reduced || !el) return restart()
    const fade = { duration: duration.fast, ease: ease.snappy, overwrite: true }
    gsap.to(el, {
      ...fade,
      opacity: 0,
      onComplete: contextSafe(() => {
        restart()
        gsap.to(el, { ...fade, opacity: 1, clearProps: 'opacity' })
      }),
    })
  })
}
