import type { ReactNode } from 'react'

/**
 * Button label that morphs between two texts (spec 05 A8): both sit in one grid cell, so the button
 * keeps the width of the wider label. Opacity + blur are CSS transitions (see .morph-label in index.css).
 */
export function MorphLabel({ active, idle, done }: { active: boolean; idle: ReactNode; done: ReactNode }) {
  return (
    <span className="morph-label grid">
      <span data-on={!active || undefined} aria-hidden={active || undefined} className="col-start-1 row-start-1 text-center">
        {idle}
      </span>
      <span data-on={active || undefined} aria-hidden={!active || undefined} className="col-start-1 row-start-1 text-center">
        {done}
      </span>
    </span>
  )
}
