import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Avatar } from '../../components/Avatar'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { usePrefs } from '../../lib/prefs'
import { useGazeFollow } from '../blob/useGazeFollow'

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
  const prefs = usePrefs()

  // Debounce: the blob only changes after the user paused typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setLayers((current) => {
        const last = current[current.length - 1]
        if (last.seed === seed) return current
        // A change during a fade jumps the running fade to its end first (drops the old layer)
        return [last, { id: nextId.current++, seed }]
      })
    }, sequence.auth.blobDebounce * 1000)
    return () => clearTimeout(timer)
  }, [seed])

  const newestId = layers[layers.length - 1].id
  // Eyes follow the mouse on desktop (spec 16 Q12); this blob is always on screen, so it always runs
  const still = reduced || !prefs.livingBlobs
  useGazeFollow(boxRef, { size: 'xl', running: true, still, seed: String(newestId) })
  useGSAP(
    (_context, contextSafe) => {
      const box = boxRef.current
      if (!box || layers.length < 2) return
      const [oldLayer, newLayer] = Array.from(box.children) as HTMLElement[]
      // Killed tweens never fire onComplete, so a stale fade cannot drop the newest layer
      gsap.killTweensOf(box.children)
      gsap.to(oldLayer, { opacity: 0, duration: duration.fast, ease: ease.snappy, overwrite: 'auto' })
      gsap.fromTo(
        newLayer,
        reduced ? { opacity: 0 } : { opacity: 0, scale: sequence.auth.blobScale },
        {
          opacity: 1,
          ...(reduced ? {} : { scale: 1 }),
          duration: reduced ? duration.fast : duration.base,
          ease: ease.snappy,
          onComplete: contextSafe!(() => setLayers((current) => (current[current.length - 1].id === newestId ? current.slice(-1) : current))),
        },
      )
    },
    { dependencies: [newestId], scope: boxRef },
  )

  return (
    <div ref={boxRef} className={`relative mx-auto size-24 ${still ? 'blob-still' : ''}`} aria-hidden="true">
      {layers.map((layer) => (
        <div key={layer.id} className="absolute inset-0">
          <Avatar username={layer.seed} size="xl" animated />
        </div>
      ))}
    </div>
  )
}
