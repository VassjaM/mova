import { fitClass } from '../fit'
import { alignClass } from './align'
import { Footnote, MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'

export function BigNumber({ slide, theme, showMissing }: LayoutProps) {
  const value = slide.value
  return (
    <div data-layout="big-number" className={`flex h-full flex-col ${alignClass(theme)}`}>
      <div className={`flex w-full flex-1 flex-col justify-center gap-6 ${alignClass(theme)}`}>
        <MissingNote slide={slide} show={showMissing} />
        {value ? (
          <div className="flex flex-col gap-3">
            {/* The counting digits are hidden from screen readers; they read the final number */}
            <p data-hero className={`${fitClass(value.text.length)} ${slide.gold ? 'text-accent' : 'text-text-hi'}`}>
              <span className="sr-only">{value.text}</span>
              <span aria-hidden="true" data-count>
                {value.text}
              </span>
            </p>
            <p data-unit className="type-label text-text-mid">
              {slide.unit}
            </p>
          </div>
        ) : null}
        <TextBlock slide={slide} />
      </div>
      <Footnote>{slide.footnote}</Footnote>
    </div>
  )
}
