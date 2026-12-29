import { fitClass } from '../fit'
import { alignClass } from './align'
import { Footnote, MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function BigNumber(props: LayoutProps) {
  const { slide, theme, showMissing } = props
  const ref = useEntrance(props)
  const value = slide.value
  return (
    <div
      ref={ref}
      data-layout="big-number"
      className={`relative flex h-full flex-col justify-center gap-6 short:flex-row short:items-center ${alignClass(theme)}`}
    >
      {value ? (
        <div className="flex flex-col gap-3 short:flex-1">
          {/* The counting digits are hidden from screen readers; they read the final number */}
          <p data-hero className={`${fitClass(value.text.length)} ${slide.gold ? 'text-accent' : 'text-text-hi'}`}>
            <span className="sr-only">{value.spoken ?? value.text}</span>
            <span aria-hidden="true" data-count>
              {value.text}
            </span>
          </p>
          {/* The spoken value already names the unit */}
          <p data-unit aria-hidden={value.spoken ? true : undefined} className="type-label text-text-mid">
            {slide.unit}
          </p>
        </div>
      ) : null}
      <div className="flex flex-col gap-2 short:flex-1">
        <MissingNote slide={slide} show={showMissing} />
        <TextBlock slide={slide} />
      </div>
      {/* Pinned to the bottom edge in every orientation */}
      <div className="absolute inset-x-0 bottom-0">
        <Footnote>{slide.footnote}</Footnote>
      </div>
    </div>
  )
}
