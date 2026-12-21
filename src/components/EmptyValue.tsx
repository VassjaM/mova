/**
 * The one empty-value mark of Crew (spec 08 §4.0): an en dash for a value cell without data.
 * Hidden from VoiceOver (it would read "en dash"), with "no data" spoken instead.
 */
export function EmptyValue({ className = '' }: { className?: string }) {
  return (
    <>
      <span aria-hidden="true" className={`tabular text-text-low ${className}`}>
        –
      </span>
      <span className="sr-only">no data</span>
    </>
  )
}
