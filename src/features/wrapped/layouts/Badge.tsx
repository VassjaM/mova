import { alignClass } from './align'
import { MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function Badge(props: LayoutProps) {
  const { slide, theme, showMissing } = props
  const ref = useEntrance(props)
  const badge = slide.badge ?? ''
  const tone = slide.gold ? 'text-accent' : 'text-text-hi'
  return (
    <div
      ref={ref}
      data-layout="badge"
      className={`flex h-full flex-col justify-center gap-8 short:flex-row short:items-center short:gap-6 ${alignClass(theme)}`}
    >
      {/* The medal: a ring (drawn from the top in W9) around the number and its unit */}
      <div data-medal className="relative size-40 shrink-0 short:size-32">
        <svg aria-hidden="true" viewBox="0 0 160 160" fill="none" className="absolute inset-0 size-full -rotate-90">
          <circle
            data-ring
            cx="80"
            cy="80"
            r="78"
            strokeWidth="4"
            className={slide.gold ? 'stroke-accent' : 'stroke-primary-text'}
          />
        </svg>
        <div data-medal-content className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <span data-medal-number className={`${badge.length > 4 ? 'type-display-m' : 'type-display-l'} ${tone}`}>
            {badge}
          </span>
          <span className="type-label-s text-text-mid">{slide.unit}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2 short:flex-1">
        <MissingNote slide={slide} show={showMissing} />
        <TextBlock slide={slide} />
      </div>
    </div>
  )
}
