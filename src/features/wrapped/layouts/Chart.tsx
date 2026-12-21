import { alignClass } from './align'
import { MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function Chart(props: LayoutProps) {
  const { slide, theme, showMissing } = props
  const ref = useEntrance(props)
  const chart = slide.chart
  if (!chart) return null
  const max = Math.max(...chart.values, 1)
  return (
    <div
      ref={ref}
      data-layout="chart"
      className={`flex h-full flex-col justify-center gap-6 short:flex-row short:items-center ${alignClass(theme)}`}
    >
      <div className="flex flex-col gap-2 short:flex-1">
        <MissingNote slide={slide} show={showMissing} />
        <TextBlock slide={slide} />
      </div>
      {/* Bars are decoration; the hidden summary below is what screen readers get */}
      <div data-chart aria-hidden="true" className="flex w-full flex-col gap-2 short:flex-1">
        <div className="flex h-40 items-end gap-1 short:h-28">
          {chart.values.map((value, i) => {
            const highlighted = chart.highlight === i
            const tone = highlighted ? (slide.gold ? 'bg-accent' : 'bg-primary') : 'bg-primary-60'
            return (
              <div key={chart.labels[i] + i} className="relative h-full flex-1">
                {value === 0 ? (
                  <span data-tick className="absolute inset-x-0 bottom-0 h-0.5 bg-primary-20" />
                ) : (
                  <span
                    data-bar
                    data-scale={value / max}
                    data-highlight={highlighted || undefined}
                    className={`absolute inset-0 origin-bottom rounded-t-xs ${tone}`}
                    style={{ transform: `scaleY(${value / max})` }}
                  />
                )}
              </div>
            )
          })}
        </div>
        <div data-chart-labels className="flex gap-1">
          {chart.labels.map((label, i) => (
            <span key={label + i} className="type-label-s flex-1 text-center text-text-low">
              {label}
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only">{chart.summary}</p>
    </div>
  )
}
