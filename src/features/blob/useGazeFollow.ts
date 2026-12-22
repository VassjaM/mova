import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { duration, sequence } from '../../lib/motion'

// Only a mouse or trackpad follows: touch devices never match, so they never load the chunk (spec 16 §6.4)
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(FINE_POINTER)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const useFinePointer = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  )

type GazeModule = typeof import('./blobGaze')
let loading: Promise<GazeModule> | null = null
// The one place that imports the chunk, and only ever after a fine pointer was seen
const loadGaze = (): Promise<GazeModule> => (loading ??= import('./blobGaze'))

interface Options {
  /** Eye-follow only exists for the sizes in `sequence.blob.gazeTravel` (56 px and up, D2). */
  size: string
  /** The blob runs (spec 16 §8). Paused: the eyes glide home and the driver stops. */
  running: boolean
  /** Reduced motion or "Animated blobs" off: no eye-follow at all. */
  still: boolean
  /** Changes when the blob's svg is replaced. */
  seed?: string
}

/**
 * Eyes follow the mouse on big living blobs (spec 16 §6.4, Q12). A blob that is paused, still, small or on a
 * touch device does nothing here and loads nothing.
 */
export function useGazeFollow(root: RefObject<HTMLElement | null>, { size, running, still, seed }: Options): void {
  const travel = (sequence.blob.gazeTravel as Record<string, number | undefined>)[size]
  const fine = useFinePointer()
  const eligible = travel !== undefined && fine && !still
  const [gaze, setGaze] = useState<GazeModule | null>(null)

  useEffect(() => {
    if (!eligible) return
    let alive = true
    void loadGaze().then((module) => alive && setGaze(module))
    return () => {
      alive = false
    }
  }, [eligible])

  // The newest svg in the blob (the sign-up blob briefly holds two while it crossfades)
  const svgOf = () => Array.from(root.current?.querySelectorAll('svg') ?? []).pop() ?? null

  // Aim while the blob runs; when it pauses the eyes glide home (the library's own pursuit time), then the driver stops.
  // `size` is a dependency on purpose: a tier change swaps the svg (Today hero <-> xl), so the old driver drops and
  // the new svg is armed (spec 15 G3).
  useEffect(() => {
    if (!gaze || !eligible || !running || travel === undefined) return
    const svg = svgOf()
    if (!svg) return
    gaze.follow(svg, travel)
    return () => gaze.release(svg, duration.slow * 1000)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- svgOf only reads the root ref
  }, [gaze, eligible, running, travel, size, seed])

  // Switch off, reduced motion or unmount: stop at once
  useEffect(() => {
    if (!gaze) return
    const svg = svgOf()
    if (!svg) return
    return () => gaze.drop(svg)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- svgOf only reads the root ref
  }, [gaze, eligible, size, seed])
}
