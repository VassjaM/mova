export interface StatLockupProps {
  /** Big number, e.g. "65". */
  number: string
  /** Small grey label, e.g. "KG". */
  label: string
  /** White value under the label, e.g. "BENCH". */
  value: string
}

/**
 * Ref. 3 pattern: the number's trimmed cap height equals the two-line stack beside it.
 * `text-box` trim in the type styles makes that align without manual offsets.
 */
export function StatLockup({ number, label, value }: StatLockupProps) {
  return (
    <div className="flex items-stretch gap-3">
      <span className="type-display-l text-text-hi">{number}</span>
      <div className="flex flex-col justify-between">
        <span className="type-label text-text-mid">{label}</span>
        <span className="type-display-xs text-text-hi">{value}</span>
      </div>
    </div>
  )
}
