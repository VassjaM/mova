import { useState } from 'react'
import { ColorsSection } from './ColorsSection'
import {
  AvatarsSection,
  ButtonsSection,
  CardsSection,
  LockupSection,
  RingSection,
  SheetSection,
  StepperSection,
} from './ComponentSections'
import { DevToolbar } from './DevToolbar'
import { HoldSection } from './HoldSection'
import { MotionSection } from './MotionSection'
import { SpacingSection } from './SpacingSection'
import { TypographySection } from './TypographySection'

/** /dev/ui: every token and component on one page, for testing on the iPhone. No data, no Supabase. */
export default function StyleguidePage() {
  // Bumped by the toolbar so token-reading sections refresh
  const [tokensVersion, setTokensVersion] = useState(0)

  return (
    <div className="min-h-dvh">
      <DevToolbar onTokensChange={() => setTokensVersion((v) => v + 1)} />
      <main className="px-safe pb-safe">
        <ColorsSection version={tokensVersion} />
        <TypographySection />
        <SpacingSection />
        <MotionSection />
        <ButtonsSection />
        <CardsSection />
        <SheetSection />
        <StepperSection />
        <RingSection />
        <AvatarsSection />
        <LockupSection />
        <HoldSection />
      </main>
    </div>
  )
}
