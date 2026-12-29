/**
 * Motion of the showcase (spec 20 §8.1): SC1 hero entrance, SC2 chapter reveal, SC5 chapter list.
 * All values come from motion.ts; every helper has its reduced-motion branch.
 */
import { useEffect, useRef, type RefObject } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { whenSplashLeaving } from '../../app/splash'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'

const landing = sequence.landing

/** The hero entrance plays once per page load. */
let heroPlayed = false
export const hasHeroPlayed = (): boolean => heroPlayed

const delayAt = (delays: readonly number[], index: number): number => delays[Math.min(index, delays.length - 1)] ?? 0

/**
 * SC1: blobs grow in, the three text groups rise, once the splash starts leaving.
 * `onPlay` fires with it, so the facts count up in view (SC3).
 */
export function useHeroEntrance(scope: RefObject<HTMLElement | null>, onPlay: () => void): void {
  const reduced = useReducedMotion()
  const played = useRef(onPlay)
  useEffect(() => {
    played.current = onPlay
  })

  useGSAP(
    (_context, contextSafe) => {
      const root = scope.current
      if (!root || heroPlayed) return
      const blobs = gsap.utils.toArray<HTMLElement>('[data-hero="blob"]', root)
      const groups = gsap.utils.toArray<HTMLElement>('[data-hero="text"]', root)
      gsap.set(blobs, { opacity: 0, scale: reduced ? 1 : landing.blobScale })
      gsap.set(groups, { opacity: 0, y: reduced ? 0 : landing.enterY })

      let cancelled = false
      const play = contextSafe!(() => {
        heroPlayed = true
        played.current()
        const to = { opacity: 1, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'opacity,transform' }
        gsap.to(blobs, { ...to, scale: 1, delay: (i: number) => (reduced ? 0 : delayAt(landing.blobDelays, i)) })
        gsap.to(groups, { ...to, y: 0, delay: (i: number) => (reduced ? 0 : delayAt(landing.restDelays, i)) })
      })
      void whenSplashLeaving().then(() => {
        if (!cancelled) play()
      })
      return () => {
        cancelled = true
      }
    },
    { scope, dependencies: [reduced], revertOnUpdate: true },
  )
}

/** SC2: each chapter's text and stage fade up once when the chapter scrolls into view, the stage a beat later. */
export function useChapterReveal(scope: RefObject<HTMLElement | null>): void {
  const reduced = useReducedMotion()
  // Chapters already shown stay shown when the motion setting flips
  const shown = useRef(new WeakSet<Element>())

  useGSAP(
    (_context, contextSafe) => {
      const root = scope.current
      if (!root || typeof IntersectionObserver === 'undefined') return
      const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]', root).filter((el) => !shown.current.has(el))
      const partsOf = (chapter: Element) => Array.from(chapter.querySelectorAll('[data-reveal]'))
      // Hidden before the first paint, so nothing flashes visible and then hides
      gsap.set(chapters.flatMap(partsOf), { opacity: 0, y: reduced ? 0 : landing.revealY })

      const reveal = contextSafe!((chapter: Element) => {
        shown.current.add(chapter)
        gsap.to(partsOf(chapter), {
          opacity: 1,
          y: 0,
          duration: reduced ? duration.fast : duration.base,
          delay: (i: number) => (reduced ? 0 : delayAt(landing.revealDelays, i)),
          ease: ease.snappy,
          clearProps: 'opacity,transform',
        })
      })
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            observer.unobserve(entry.target)
            reveal(entry.target)
          }
        },
        // A tenth of the window in from the bottom, so the chapter is clearly on screen
        { rootMargin: '0px 0px -10% 0px' },
      )
      chapters.forEach((chapter) => observer.observe(chapter))
      return () => observer.disconnect()
    },
    { scope, dependencies: [reduced], revertOnUpdate: true },
  )
}

/** SC5: the compact chapter list drops in and fades out. `onClosed` unmounts it after the exit. */
export function useListMotion(ref: RefObject<HTMLElement | null>, open: boolean, onClosed: () => void): void {
  const reduced = useReducedMotion()
  const closed = useRef(onClosed)
  useEffect(() => {
    closed.current = onClosed
  })

  useGSAP(
    () => {
      const el = ref.current
      if (!el) return
      // Same small travel as a dashboard block
      const travel = reduced ? 0 : -sequence.progress.blockY
      // overwrite: opening again must stop a running close, or its onComplete would still remove the content
      if (open) {
        gsap.fromTo(el, { opacity: 0, y: travel }, { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, overwrite: true, clearProps: 'opacity,transform' })
      } else {
        gsap.to(el, { opacity: 0, duration: duration.fast, ease: ease.snappy, overwrite: true, onComplete: () => closed.current() })
      }
    },
    { dependencies: [open, reduced], revertOnUpdate: false },
  )
}
