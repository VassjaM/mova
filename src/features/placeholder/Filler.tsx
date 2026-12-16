import { FILLER_TEXT } from './data'

/** Static text blocks so a placeholder panel is tall enough to scroll (spec 02 §7). */
export function Filler({ count }: { count: number }) {
  return (
    <div className="flex max-w-[var(--measure)] flex-col gap-4">
      {Array.from({ length: count }, (_, i) => (
        <p key={i} className="type-body-s text-text-low">
          {FILLER_TEXT}
        </p>
      ))}
    </div>
  )
}
