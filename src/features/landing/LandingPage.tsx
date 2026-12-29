import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { hasHeroPlayed, useHeroEntrance, useMomentReveal, type RevealedMoment } from '../../animations/landingMotion'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { markAppReady } from '../../app/splash'
import { ButtonLink } from '../../components/ButtonLink'
import { CLOSING_POSE, CLOSING_SEEDS, HERO_POSES, HERO_SEEDS } from './demoBlobs'
import { DemoBlob } from './DemoBlob'
import { LandingMoments } from './LandingMoments'

const POSTER_LINES = ['SHOW UP.', 'LOG IT.', 'TOGETHER.']
const RING_VALUE = 2 / 3

const textLink = 'type-body-m inline-flex min-h-12 items-center text-text-mid underline underline-offset-4 hover:text-text-hi medium:transition-colors'

/** Start page for signed-out visitors (spec 11). Public and anonymous: no Supabase request, no member data. */
export default function LandingPage() {
  const mainRef = useRef<HTMLElement>(null)
  const insideRef = useRef<HTMLHeadingElement>(null)
  const reduced = useReducedMotion()
  // Back from /login (or a second mount): no entrance, everything is shown at once (L2)
  const [returning] = useState(hasHeroPlayed)
  const instant = returning || typeof IntersectionObserver === 'undefined'
  const [ringValue, setRingValue] = useState(instant ? RING_VALUE : 0)
  const [holdRevealed, setHoldRevealed] = useState(false)

  useEffect(() => {
    document.title = 'MOVA · Train with your crew'
    markAppReady()
  }, [])

  useLayoutEffect(() => {
    if (returning) window.scrollTo(0, 0) // back from /login: start at the top (spec 11 §8)
    return () => window.scrollTo(0, 0) // the next page (login, signup) must open at the top
  }, [returning])

  useHeroEntrance(mainRef, returning)
  useMomentReveal(mainRef, {
    instant,
    onReveal: (moment: RevealedMoment) => {
      if (moment === 'ring') setRingValue(RING_VALUE)
      else setHoldRevealed(true)
    },
  })

  // Button alternative to scrolling (spec 11 §6.7)
  const scrollToInside = () => {
    const heading = insideRef.current
    if (!heading) return
    heading.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    heading.focus({ preventScroll: true })
  }

  return (
    <main
      ref={mainRef}
      className="px-safe mx-auto w-full max-w-[var(--content-max)] expanded:grid expanded:grid-cols-[1fr_var(--column-max)] expanded:gap-x-12"
    >
      {/* Hero: one screen on a phone, sticky on wide screens */}
      <header className="pt-safe pb-safe flex min-h-svh flex-col expanded:sticky expanded:top-0 expanded:h-svh">
        <div className="flex h-6 items-center justify-between">
          <p data-hero="label" className="type-label text-text-mid">
            MOVA
          </p>
          <div aria-hidden="true" className="flex items-center">
            {HERO_SEEDS.map((seed, index) => (
              <DemoBlob key={seed} seed={seed} size="xs" pose={HERO_POSES[index]!} surface="bg" data-hero-blob="" className={index > 0 ? '-ml-1.5' : ''} />
            ))}
          </div>
        </div>
        <p data-hero="label" className="type-label mt-6 text-text-mid">
          WORKOUTS WITH FRIENDS
        </p>
        <h1 className="type-display-poster mt-4 text-text-hi">
          {/* One piece for VoiceOver; the block lines below are only the picture */}
          <span className="sr-only">Show up. Log it. Together.</span>
          <span aria-hidden="true" className="block">
          {POSTER_LINES.map((line) => (
            // Clip mask for the rise; the padding keeps Bebas overshoot (O, S, the period) from being cut
            <span key={line} className="-my-[0.08em] block overflow-clip py-[0.08em]">
              <span data-hero="line" className="block">
                {line}
              </span>
            </span>
          ))}
          </span>
        </h1>
        <p data-hero="rest" className="type-body-l mt-4 max-w-[var(--measure)] text-text-mid">
          Log a set with one hold. Hit your weekly goal. See how your crew is doing.
        </p>
        {/* Pushes the actions into the thumb zone */}
        <div className="min-h-6 flex-1" />
        <div className="flex flex-col gap-2 medium:max-w-(--action-max)">
          <div data-hero="rest">
            <ButtonLink to="/login" className="w-full">
              LOG IN
            </ButtonLink>
          </div>
          <div data-hero="rest" className="flex items-center justify-between">
            <Link to="/signup" className={textLink}>
              Join with a code
            </Link>
            <button type="button" onClick={scrollToInside} className={`${textLink} expanded:hidden`}>
              What&apos;s inside <span aria-hidden="true">&nbsp;↓</span>
            </button>
          </div>
        </div>
      </header>

      <div className="pb-safe">
        <section aria-labelledby="inside" className="mt-[var(--section-gap)] expanded:mt-0 expanded:pt-safe">
          <h2 id="inside" ref={insideRef} tabIndex={-1} className="type-display-m mb-6 text-text-hi outline-none">
            WHAT&apos;S INSIDE
          </h2>
          <LandingMoments ringValue={ringValue} ringSnap={instant} holdRevealed={holdRevealed} instant={instant} />
          {/* For visitors without an invite: the app with made-up data (spec 20 §6.13) */}
          <ButtonLink to="/showcase" variant="secondary" className="mt-6 w-full medium:max-w-(--action-max)">
            SEE IT IN ACTION
          </ButtonLink>
        </section>

        <section
          aria-labelledby="join"
          data-reveal=""
          data-moment="closing"
          className="mt-[var(--section-gap)] mb-[var(--section-gap)] flex flex-col gap-4"
        >
          <p className="type-label text-text-mid">INVITE-ONLY</p>
          <h2 id="join" className="type-display-l text-balance text-text-hi">
            JOIN THE CREW.
          </h2>
          {/* "Your spot": five blobs and a free place (decorative) */}
          <div aria-hidden="true" className="flex items-center gap-2">
            {CLOSING_SEEDS.map((seed) => (
              <DemoBlob key={seed} seed={seed} size="s" pose={CLOSING_POSE} data-blob="" />
            ))}
            <span data-blob="empty" className="relative inline-flex">
              {/* Same plain circle the Avatar draws without a name */}
              <span className="size-8 rounded-full bg-surface-3" />
              <svg
                viewBox="0 0 16 16"
                className="absolute inset-0 m-auto size-4 stroke-text-mid"
                fill="none"
                strokeWidth="1.5"
                strokeLinecap="round"
              >
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
          </div>
          <p className="type-body-m text-text-mid">
            There is no open sign-up. A friend sends you an invite link, you pick a name, and you&apos;re in.
          </p>
          <ButtonLink to="/signup" variant="secondary" className="w-full medium:max-w-(--action-max)">
            JOIN WITH A CODE
          </ButtonLink>
          <Link to="/login" className={`${textLink} self-start`}>
            Already a member? Log in
          </Link>
        </section>
      </div>
    </main>
  )
}
