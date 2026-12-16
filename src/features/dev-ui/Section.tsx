import type { ReactNode } from 'react'
import type { SECTIONS } from './sections'

interface SectionProps {
  id: (typeof SECTIONS)[number][0]
  title: string
  children: ReactNode
}

export function Section({ id, title, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-32 py-[var(--section-gap)]">
      <h2 className="type-display-m mb-6 text-text-hi">{title}</h2>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  )
}

/** Small caption above a demo block. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="type-label text-text-mid">{children}</p>
}

/** Plain explanatory note. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="type-body-s text-text-mid">{children}</p>
}
