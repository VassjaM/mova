import type { ReactNode } from 'react'
import type { ResolvedSlide } from '../engine/types'

/** Slide title: Bebas, one step down for long titles. The `data-w` hooks are the targets of W5. */
export function Title({ children }: { children: string }) {
  const size = children.length > 20 ? 'type-display-s' : 'type-display-m'
  return (
    <h2 data-w="title" className={`${size} text-balance break-words text-text-hi`}>
      {children}
    </h2>
  )
}

export function Subtitle({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p data-w="subtitle" className="type-body-l break-words text-text-mid">
      {children}
    </p>
  )
}

export function Footnote({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p data-w="footnote" className="type-body-s text-text-low">
      {children}
    </p>
  )
}

/** Title and subtitle together, the standard block under or beside the hero. */
export function TextBlock({ slide }: { slide: ResolvedSlide }) {
  return (
    <div className="flex flex-col gap-2">
      <Title>{slide.title}</Title>
      <Subtitle>{slide.subtitle}</Subtitle>
    </div>
  )
}

/** Preview ALL SLIDES: a slide whose values were missing says so. */
export function MissingNote({ slide, show }: { slide: ResolvedSlide; show?: boolean }): ReactNode {
  if (!show || slide.missing.length === 0) return null
  return <p className="type-body-s text-text-mid">missing: {[...new Set(slide.missing)].join(', ')}</p>
}
