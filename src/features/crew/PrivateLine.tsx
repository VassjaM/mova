import { LivingBlob } from '../../components/LivingBlob'
import { displayName, type CrewRow } from './crew'

const MAX_SHOWN = 6

/** "Also in the crew: Ana, Ben": members who do not share (spec 08 §4.1). Nothing to open, so not pressable. */
export function PrivateLine({ rows }: { rows: readonly CrewRow[] }) {
  if (rows.length === 0) return null
  const shown = rows.slice(0, MAX_SHOWN)
  const more = rows.length - shown.length
  return (
    <p className="type-body-s flex flex-wrap items-center gap-x-2 gap-y-1 text-text-low">
      <span>Also in the crew:</span>
      <span className="flex items-center -space-x-1" aria-hidden="true">
        {shown.map((row) => (
          <LivingBlob key={row.user_id} username={row.username} size="xs" panel="crew" playList="private" />
        ))}
      </span>
      <span>
        {shown.map(displayName).join(', ')}
        {more > 0 ? ` + ${more} more` : ''}
      </span>
    </p>
  )
}
