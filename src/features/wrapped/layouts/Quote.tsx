import { fitClass, textGlyphs } from '../fit'
import { alignClass } from './align'
import { MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function Quote(props: LayoutProps) {
  const { slide, theme, showMissing } = props
  const ref = useEntrance(props)
  return (
    <div
      ref={ref}
      data-layout="quote"
      className={`flex h-full flex-col justify-center gap-6 short:flex-row short:items-center ${alignClass(theme)}`}
    >
      {slide.hero ? (
        <p data-hero className={`${fitClass(textGlyphs(slide.hero))} text-balance break-words text-text-hi short:flex-1`}>
          {slide.hero}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 short:flex-1">
        <MissingNote slide={slide} show={showMissing} />
        <TextBlock slide={slide} />
      </div>
    </div>
  )
}
