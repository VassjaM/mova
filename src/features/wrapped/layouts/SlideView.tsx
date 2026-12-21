import type { LayoutProps } from './types'

/** Temporary generic slide (replaced by the real layouts in the next commit). */
export function SlideView({ slide }: LayoutProps) {
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <h2 className="type-display-m text-text-hi">{slide.title}</h2>
      {slide.subtitle ? <p className="type-body-l text-text-mid">{slide.subtitle}</p> : null}
    </div>
  )
}
