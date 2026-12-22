import type { ComponentProps } from 'react'
import { Avatar } from '../../components/Avatar'
import type { DemoPose } from './demoBlobs'

type Surface = 'bg' | 'surface-1'

// Literal class names, so Tailwind can see them
const outlineClass: Record<Surface, string> = {
  bg: 'outline-2 outline-bg',
  'surface-1': 'outline-2 outline-surface-1',
}

/**
 * One decorative demo blob (spec 11 §4.6). The outline has the colour of the surface behind it,
 * so overlapping blobs read as separate ones without a new colour. `alt=""`, no ring.
 */
export function DemoBlob({
  seed,
  size,
  pose,
  surface,
  className = '',
  ...rest
}: {
  seed: string
  size: ComponentProps<typeof Avatar>['size']
  /** A still face baked into the static image (spec 16 Q10). */
  pose: DemoPose
  /** Draw the separating outline; leave out when blobs do not overlap. */
  surface?: Surface
  className?: string
  'data-hero-blob'?: string
  'data-blob'?: string
  'data-crowd'?: number
}) {
  return (
    <span {...rest} className={`inline-flex rounded-full ${surface ? outlineClass[surface] : ''} ${className}`}>
      <Avatar username={seed} size={size} expression={pose} />
    </span>
  )
}
