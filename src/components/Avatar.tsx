import { Blobatar } from '@blobatar/react'

type AvatarSize = 'xs' | 's' | 'm' | 'l' | 'xl'

const pixels: Record<AvatarSize, number> = { xs: 24, s: 32, m: 40, l: 56, xl: 96 }

export interface AvatarProps {
  /** Seed for the blob (PLAN §9). Empty or missing renders a plain circle. */
  username?: string
  size?: AvatarSize
  /** "Me / active" ring in chalk (never gold). */
  ring?: boolean
  /** Decorative when the name is shown next to it; otherwise the display name is the alt text. */
  alt?: string
}

/** Blobatar on our own surface: natural per-name hues, no background of its own (spec 01 §8.6). */
export function Avatar({ username, size = 'm', ring = false, alt = '' }: AvatarProps) {
  const px = pixels[size]
  const name = username?.trim()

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
        // Static <img> mode; animation only at xl on a single profile header (later phase)
        <Blobatar name={name} size={px} background={false} alt={alt} />
      ) : null}
    </span>
  )
}
