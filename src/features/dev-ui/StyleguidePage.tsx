import { useEffect, useState } from 'react'
import { markAppReady } from '../../app/splash'
import { ColorsSection } from './ColorsSection'
import {
  ButtonsSection,
  CardsSection,
  LockupSection,
  RingSection,
  SheetSection,
  StepperSection,
  TextFieldSection,
} from './ComponentSections'
import { AvatarsSection } from './AvatarsSection'
import { DevToolbar } from './DevToolbar'
import { BrowseSection } from './BrowseSection'
import { CardioSection } from './CardioSection'
import { FocusSection } from './FocusSection'
import { HoldSection } from './HoldSection'
import { CrewSection } from './CrewSection'
import { ProgressSection } from './ProgressSection'
import { MotionSection } from './MotionSection'
import { SpacingSection } from './SpacingSection'
import { versionLabel } from '../../lib/version'
import { TierProbe } from './TierProbe'
import { TypographySection } from './TypographySection'

/** /dev/ui: every token and component on one page, for testing on the iPhone. No data, no Supabase. */
export default function StyleguidePage() {
  // Bumped by the toolbar so token-reading sections refresh
  const [tokensVersion, setTokensVersion] = useState(0)
  useEffect(() => {
    markAppReady()
  }, [])

  return (
    <div className="mx-auto min-h-dvh max-w-[var(--column-max)]">
      <DevToolbar onTokensChange={() => setTokensVersion((v) => v + 1)} />
      <TierProbe />
      <p className="type-body-s px-safe pt-2 text-text-low">{versionLabel()}</p>
      <main className="px-safe pb-safe">
        <ColorsSection version={tokensVersion} />
        <TypographySection />
        <SpacingSection />
        <MotionSection />
        <ButtonsSection />
        <CardsSection />
        <SheetSection />
        <StepperSection />
        <TextFieldSection />
        <RingSection />
        <AvatarsSection />
        <LockupSection />
        <HoldSection />
        <FocusSection />
        <CardioSection />
        <BrowseSection />
        <ProgressSection />
        <CrewSection />
      </main>
    </div>
  )
}
