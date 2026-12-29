import { useEffect, useState } from 'react'
import { Button } from './Button'

const Chevron = ({ left }: { left: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)

/**
 * Readout above a chart: the selected point's date and value plus the ‹ / › buttons, which are the
 * button alternative to tapping and scrubbing (spec 07 §5). The text swap is not animated (C5).
 */
export function ChartReadout({
  label,
  value,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  announce = true,
}: {
  label: string
  value: string
  onPrev: (() => void) | null
  onNext: (() => void) | null
  prevLabel: string
  nextLabel: string
  /** false = no live region: the chart next to it speaks for itself (spec 20 §6.8.3). */
  announce?: boolean
}) {
  // Announced 300 ms after the last change, so a scrub does not chatter (spec 07 §12)
  const [spoken, setSpoken] = useState('')
  useEffect(() => {
    if (!announce) return
    const timer = window.setTimeout(() => setSpoken(`${label}, ${value}`), 300)
    return () => window.clearTimeout(timer)
  }, [announce, label, value])

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0" aria-hidden="true">
        <span className="type-label block text-text-mid">{label}</span>
        <span className="type-display-xs tabular block text-text-hi">{value}</span>
      </p>
      {announce ? (
        <span className="sr-only" role="status" aria-live="polite">
          {spoken}
        </span>
      ) : null}
      <div className="flex shrink-0 gap-1">
        <Button variant="ghost" size="icon" icon={<Chevron left />} aria-label={prevLabel} disabled={!onPrev} onClick={() => onPrev?.()} />
        <Button variant="ghost" size="icon" icon={<Chevron left={false} />} aria-label={nextLabel} disabled={!onNext} onClick={() => onNext?.()} />
      </div>
    </div>
  )
}
