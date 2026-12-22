import { Blobatar } from '@blobatar/react'
import 'blobatar/motion.css'
import { expressionOf, type BlobPose } from '../features/blob/mood'

export type AvatarSize = 'xs' | 's' | 'm' | 'hero' | 'l' | 'xl'

// hero (64 px) is the Today header blob (spec 16 §4.1)
const pixels: Record<AvatarSize, number> = { xs: 24, s: 32, m: 40, hero: 64, l: 56, xl: 96 }

export interface AvatarProps {
  /** Seed for the blob (PLAN §9). Empty or missing renders a plain circle. */
  username?: string
  size?: AvatarSize
  /** "Me / active" ring in chalk (never gold). */
  ring?: boolean
  /** Decorative when the name is shown next to it; otherwise the display name is the alt text. */
  alt?: string
  /** Living blob: inline SVG with the library's idle loop. Static under reduced motion (blobatar's own CSS). */
  animated?: boolean
  /** Face to wear. Omitted = the seed's own eyes (idle). Never carries state by itself: callers pass a mood (spec 16 §5). */
  expression?: BlobPose
}

/** Blobatar on our own surface: natural per-name hues, no background of its own (spec 01 §8.6). */
export function Avatar({ username, size = 'm', ring = false, alt = '', animated = false, expression }: AvatarProps) {
  const px = pixels[size]
  const name = username?.trim()
  const face = expression ? expressionOf(expression) : undefined

  return (
    <span
      className={[
        'inline-block shrink-0 overflow-clip rounded-full',
        name ? 'bg-surface-2' : 'bg-surface-3',
        ring ? 'outline-2 outline-offset-2 outline-primary-text' : '',
      ].join(' ')}
      style={{ width: px, height: px }}
    >
      {name ? (
        animated ? (
          <Blobatar name={name} size={px} background={false} title={alt || undefined} animate="always" expression={face} />
        ) : (
          // Static <img> mode; the pose is baked into the image
          <Blobatar name={name} size={px} background={false} alt={alt} expression={face} />
        )
      ) : null}
    </span>
  )
}
