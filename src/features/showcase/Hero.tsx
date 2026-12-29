import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { LivingBlob } from '../../components/LivingBlob'
import { RollingNumber } from '../../components/RollingNumber'
import { AUTHOR } from './author'
import { jumpToChapter } from './chapterJump'
import { CHAPTERS } from './chapters'
import { HERO_SEEDS } from './data'
import { FACTS, REPO_URL } from './facts'
import { hasHeroPlayed, useHeroEntrance } from './showcaseMotion'
import { textLink } from './textLink'
import { useOpenMovaPath } from './useOpenMovaPath'

/** One number of the facts row. Zeros keep the width, so every digit has a slot to roll from (SC3). */
function Fact({ value, unit, label, counted }: { value: number; unit?: string; label: string; counted: boolean }) {
  const digits = String(value).length

  return (
    <li className="flex min-w-0 flex-col gap-1 rounded-m bg-surface-1 px-2 py-3">
      <span className="type-display-m flex items-baseline gap-1 text-text-hi">
        <RollingNumber value={counted ? value : 0} format={(n) => String(n).padStart(digits, '0')} />
        {unit}
      </span>
      <span className="type-label-s text-text-low">{label}</span>
    </li>
  )
}

/** The first screen (M1): what MOVA is, who built it and that every number is made up, actions in the thumb zone. */
export function Hero() {
  const rootRef = useRef<HTMLDivElement>(null)
  const [counted, setCounted] = useState(hasHeroPlayed)
  const signedIn = useOpenMovaPath() === '/today'
  useHeroEntrance(rootRef, () => setCounted(true))

  return (
    // One screen tall together with the header rows above it
    <div
      ref={rootRef}
      className="flex min-h-[calc(100svh-2*var(--header-row)-max(env(safe-area-inset-top),var(--page-top)))] flex-col medium:min-h-[calc(100svh-var(--header-row)-max(env(safe-area-inset-top),var(--page-top)))] expanded:min-h-svh expanded:pt-safe"
    >
      {/* Five blobs fill 320 px exactly; wider screens give them air */}
      <div className="mt-4 flex max-w-[19.5rem] justify-between">
        {HERO_SEEDS.map((seed, index) => (
          <span key={seed} data-hero="blob" className="inline-flex">
            <LivingBlob username={seed} size="l" label={`Say hi, blob ${index + 1} of ${HERO_SEEDS.length}`} />
          </span>
        ))}
      </div>
      <div data-hero="text">
        <p className="type-label mt-6 text-text-mid">A workout tracker for friends</p>
        <h1 className="type-display-poster mt-3 text-text-hi">MOVA</h1>
        <p className="type-body-l mt-4 max-w-[var(--measure)] text-text-mid">Log a set with one hold. Hit your weekly goal. See how your crew is doing.</p>
      </div>
      <div data-hero="text">
        <p className="type-body-m mt-3 text-text-hi">
          Built by {AUTHOR.name}, {AUTHOR.role}
        </p>
        <ul className="mt-4 grid max-w-[var(--column-max)] grid-cols-3 gap-2">
          <Fact value={FACTS.specs} label="Specs" counted={counted} />
          <Fact value={FACTS.releases.length} label="Releases" counted={counted} />
          {/* The rule of the phone check: no release may move a pixel it did not mean to */}
          <Fact value={0} unit="px" label="Phone diff" counted={counted} />
        </ul>
      </div>
      <div className="min-h-6 flex-1" />
      <div data-hero="text" className="pb-4">
        <p className="type-body-s mb-3 text-text-low">All data on this page is made up.</p>
        <Button size="l" className="w-full medium:max-w-(--action-max)" onClick={() => jumpToChapter(CHAPTERS[0]!.id)}>
          See it move <span aria-hidden="true">↓</span>
        </Button>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 medium:max-w-(--action-max)">
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={textLink}>
            Source on GitHub <span aria-hidden="true">&nbsp;↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <Link to={signedIn ? '/today' : '/login'} className={textLink}>
            {signedIn ? 'Open MOVA' : 'Log in to MOVA'}
          </Link>
        </div>
      </div>
    </div>
  )
}
