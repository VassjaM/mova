/**
 * One big flat shape per chapter (spec 21 §3.4), as path data: the SVG behind the slide and the share canvas
 * (Path2D) draw the same. Decoration only: no number, nothing that looks like a map or a route.
 */
import type { Chapter } from './chapters.ts'

/** The phone frame the paths are drawn in (from the approved mockup). */
export const SHAPE_BOX = { width: 390, height: 844 } as const

export interface Shape {
  /** A filled path; holes are cut with the even-odd rule. */
  fill?: string
  /** Stroked paths, all of the same width. */
  lanes?: { width: number; paths: string[] }
}

export const SHAPES: Record<Chapter, Shape | null> = {
  // Rising disc
  start: { fill: 'M195 310a330 330 0 1 0 0 660a330 330 0 1 0 0-660z' },
  // Weight plate
  strength: { fill: 'M195 142a280 280 0 1 0 0 560a280 280 0 0 0 0-560zm0 236a44 44 0 1 1 0 88a44 44 0 0 1 0-88z' },
  // Running-track lanes, inner to outer
  cardio: {
    lanes: {
      width: 30,
      paths: [
        'M60 350a135 135 0 0 1 270 0v150a135 135 0 0 1 -270 0z',
        'M18 350a177 177 0 0 1 354 0v150a177 177 0 0 1 -354 0z',
        'M-24 350a219 219 0 0 1 438 0v150a219 219 0 0 1 -438 0z',
        'M-66 350a261 261 0 0 1 522 0v150a261 261 0 0 1 -522 0z',
      ],
    },
  },
  // Black, so gold has the stage
  medal: null,
  // Two hills
  crew: { fill: 'M-60 1000V610C-20 470 120 450 190 590C250 420 410 430 450 600V1000z' },
}
