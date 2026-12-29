import type { Chapter } from '../chapters'
import { SHAPE_BOX, SHAPES } from '../shapes'

/** The shape behind a chapter's slides; fills its box and is cut at its edges. */
export function ChapterShape({ chapter }: { chapter: Chapter }) {
  const shape = SHAPES[chapter]
  if (!shape) return null
  return (
    <svg
      viewBox={`0 0 ${SHAPE_BOX.width} ${SHAPE_BOX.height}`}
      preserveAspectRatio="xMidYMid slice"
      className="wrapped-shape absolute inset-0 size-full"
    >
      {shape.fill ? <path d={shape.fill} fillRule="evenodd" /> : null}
      {shape.lanes?.paths.map((d) => <path key={d} data-lane d={d} strokeWidth={shape.lanes?.width} />)}
    </svg>
  )
}
