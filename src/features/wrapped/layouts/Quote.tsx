import { fitClass, textGlyphs } from '../fit'
import { alignClass } from './align'
import { MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'

export function Quote({ slide, theme, showMissing }: LayoutProps) {
  return (
    <div data-layout="quote" className={`flex h-full flex-col justify-center gap-6 ${alignClass(theme)}`}>
      <MissingNote slide={slide} show={showMissing} />
      {slide.hero ? (
        <p data-hero className={`${fitClass(textGlyphs(slide.hero))} text-balance break-words text-text-hi`}>
          {slide.hero}
        </p>
      ) : null}
      <TextBlock slide={slide} />
    </div>
  )
}
