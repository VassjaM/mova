import type { ResolvedSlide, ThemeDef } from '../engine/types'

/** The player's list of running animations: any navigation finishes them first (spec 09 §8 interruption rule). */
export interface AnimationRegistry {
  add(animation: gsap.core.Animation): void
  /** True the first time a key is asked in this playthrough (the medal haptic fires once). */
  once(key: string): boolean
}

/** What every layout receives (spec 09 §6.2). */
export interface LayoutProps {
  slide: ResolvedSlide
  theme: ThemeDef
  year: number
  /** Username for the intro avatar. */
  avatarName: string
  /** Preview ALL SLIDES: show which stat values were missing. */
  showMissing?: boolean
  /** Outro actions. */
  onReplay: () => void
  onDone: () => void
  /** Play the entrance (first view in this playthrough); false shows the final state at once. */
  play: boolean
  /** Reduced motion: opacity only, final values at once. */
  reduced: boolean
  /** Seconds before the entrance starts (after the frame fade or the slide shift). */
  delay: number
  registry: AnimationRegistry
  /** The slide stands still: its entrance ended (or there was none). */
  onSettled: () => void
}
