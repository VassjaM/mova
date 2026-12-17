import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Avatar } from '../../components/Avatar'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'

const DEBOUNCE_MS = 200 // spec 05 §11 A3
const MIN_SEED = 3 // shorter usernames show the plain circle (spec 05 §9.3.1)

interface Layer {
  id: number
  seed: string
}

/**
 * The big sign-up avatar that follows the username (spec 05 A3). At most two layers: the new
 * one fades in over the old one, then the old one is dropped.
 */
export function LiveBlobatar({ username }: { username: string }) {
  const reduced = useReducedMotion()
  const seed = username.length >= MIN_SEED ? username : ''
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, seed }])
  const nextId = useRef(1)
  const boxRef = useRef<HTMLDivElement>(null)

  // Debounce: the blob only changes after the user paused typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setLayers((current) => {
        const last = current[current.length - 1]
        if (last.seed === seed) return current
        // A change during a fade jumps the running fade to its end first (drops the old layer)
        return [last, { id: nextId.current++, seed }]
      })
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [seed])

  const newestId = layers[layers.length - 1].id
  useGSAP(
    (_context, contextSafe) => {
      const box = boxRef.current
      if (!box || layers.length < 2) return
      const [oldLayer, newLayer] = Array.from(box.children) as HTMLElement[]
      gsap.to(oldLayer, { opacity: 0, duration: duration.fast, ease: ease.snappy, overwrite: 'auto' })
      gsap.fromTo(
        newLayer,
        { opacity: 0, scale: reduced ? 1 : sequence.auth.blobScale },
        {
          opacity: 1,
          scale: 1,
          duration: reduced ? duration.fast : duration.base,
          ease: ease.snappy,
          onComplete: contextSafe!(() => setLayers((current) => current.filter((layer) => layer.id === newestId))),
        },
      )
    },
    { dependencies: [newestId], scope: boxRef },
  )

  return (
    <div ref={boxRef} className="relative mx-auto size-24" aria-hidden="true">
      {layers.map((layer) => (
        <div key={layer.id} className="absolute inset-0">
          <Avatar username={layer.seed} size="xl" animated />
        </div>
      ))}
    </div>
  )
}
