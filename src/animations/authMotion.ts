/**
 * Motion helpers of the auth pages (spec 05 §11): A1 entrance, A2 step change, A4/A5 field errors,
 * A6 welcome. All values come from motion.ts; every helper has its reduced-motion branch.
 */
import { useRef, useState, type RefObject } from 'react'
import { whenSplashLeaving } from '../app/splash'
import { gsap, SplitText, useGSAP } from '../lib/gsap'
import { duration, ease, sequence } from '../lib/motion'
import { useReducedMotion } from './useReducedMotion'

const { auth } = sequence

/** A1: elements marked `data-enter` fade/slide in after the splash starts leaving. */
export function useAuthEntrance(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = []): void {
  const reduced = useReducedMotion()
  useGSAP(
    (_context, contextSafe) => {
      const groups = gsap.utils.toArray<HTMLElement>('[data-enter]', scope.current)
      if (groups.length === 0) return
      gsap.set(groups, { opacity: 0, y: reduced ? 0 : auth.enterY })
      let cancelled = false
      const play = contextSafe!(() => {
        gsap.to(groups, {
          opacity: 1,
          y: 0,
          duration: reduced ? duration.fast : duration.base,
          ease: ease.snappy,
          delay: (index: number) => (reduced ? 0 : (auth.enterDelays[index] ?? auth.enterDelays.at(-1)!)),
          clearProps: 'opacity,transform',
        })
      })
      void whenSplashLeaving().then(() => {
        if (!cancelled) play()
      })
      return () => {
        cancelled = true
      }
    },
    { scope, dependencies: [reduced, ...dependencies], revertOnUpdate: true },
  )
}

/**
 * A4 + A5: when `tick` increases, shake the field group and fade the error message in.
 * Reduced motion: no shake, message fades only.
 */
export function useFieldErrorFeedback(group: RefObject<HTMLElement | null>, tick: number): void {
  const reduced = useReducedMotion()
  // A tick that already existed at mount (step 1 remounting after BACK) is old news: no shake
  const mountTick = useRef(tick)
  useGSAP(
    () => {
      const element = group.current
      if (tick === 0 || !element) return
      const messages = element.querySelectorAll('[data-field-error]')
      if (messages.length > 0) {
        gsap.fromTo(
          messages,
          { opacity: 0, y: reduced ? 0 : -auth.errorY },
          { opacity: 1, y: 0, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity,transform' },
        )
      }
      if (reduced || tick === mountTick.current) return
      const segment = auth.shake / auth.shakeX.length
      const timeline = gsap.timeline({ defaults: { duration: segment, ease: ease.soft } })
      for (const x of auth.shakeX) timeline.to(element, { x })
      timeline.set(element, { clearProps: 'transform' })
    },
    { dependencies: [tick], scope: group, revertOnUpdate: true },
  )
}

/**
 * A2: slide the content out, swap the step, slide the new step in.
 * `desired` is what the URL says; the returned `shown` lags behind during the exit animation.
 */
export function useStepTransition(
  target: RefObject<HTMLElement | null>,
  desired: 1 | 2,
): { shown: 1 | 2 } {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState<1 | 2>(desired)
  const arrivedRef = useRef(false)

  // Exit
  useGSAP(
    (_context, contextSafe) => {
      const element = target.current
      if (!element) return
      if (shown === desired) {
        gsap.set(element, { clearProps: 'opacity,transform' }) // an interrupted exit must not leave it faded
        return
      }
      const forward = desired > shown
      gsap.to(element, {
        opacity: 0,
        x: reduced ? 0 : (forward ? -1 : 1) * auth.stepShift,
        duration: duration.fast,
        ease: ease.snappy,
        onComplete: contextSafe!(() => {
          arrivedRef.current = true
          setShown(desired)
        }),
      })
    },
    { dependencies: [desired, shown, reduced], scope: target, revertOnUpdate: true },
  )

  // Entrance of the newly shown step (not on first mount: A1 covers that)
  useGSAP(
    () => {
      const element = target.current
      if (!element || !arrivedRef.current) return
      arrivedRef.current = false
      const forward = shown === 2
      gsap.fromTo(
        element,
        { opacity: 0, x: reduced ? 0 : (forward ? 1 : -1) * auth.stepShift },
        { opacity: 1, x: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'opacity,transform' },
      )
    },
    { dependencies: [shown], scope: target, revertOnUpdate: true },
  )

  return { shown }
}

/** A6: welcome moment after sign-up. Elements: [data-welcome="avatar|headline|rest"]. */
/** Returns true once the avatar entrance has landed (spec 16 BL9: the blob smiles then). */
export function useWelcomeMotion(scope: RefObject<HTMLElement | null>): boolean {
  const reduced = useReducedMotion()
  const [landed, setLanded] = useState(false)
  useGSAP(
    () => {
      const root = scope.current
      if (!root) return
      const avatar = root.querySelector('[data-welcome="avatar"]')
      const headline = root.querySelector<HTMLElement>('[data-welcome="headline"]')
      const rest = root.querySelectorAll('[data-welcome="rest"]')

      if (reduced) {
        gsap.from([avatar, headline, ...rest], { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => setLanded(true) })
        return
      }

      const timeline = gsap.timeline()
      timeline.from(avatar, {
        opacity: 0,
        scale: auth.welcomeAvatarScale,
        duration: duration.emphasis,
        ease: ease.bouncy,
        onComplete: () => setLanded(true),
      })
      if (headline) {
        const split = SplitText.create(headline, { type: 'words', mask: 'words' })
        timeline.from(
          split.words,
          { yPercent: 100, duration: duration.base, ease: ease.snappy, stagger: duration.stagger },
          auth.welcomeHeadlineDelay,
        )
        timeline.from(
          rest,
          { opacity: 0, y: auth.welcomeRestY, duration: duration.base, ease: ease.snappy },
          auth.welcomeHeadlineDelay + auth.welcomeRestDelay,
        )
        return () => split.revert()
      }
      timeline.from(rest, { opacity: 0, y: auth.welcomeRestY, duration: duration.base, ease: ease.snappy }, auth.welcomeRestDelay)
    },
    { scope, dependencies: [reduced] },
  )
  return landed
}
