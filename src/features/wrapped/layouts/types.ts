import type { ResolvedSlide, ThemeDef } from '../engine/types'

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
}
