import { alignClass } from './align'
import { MissingNote, TextBlock } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function Ranking(props: LayoutProps) {
  const { slide, theme, showMissing } = props
  const ref = useEntrance(props)
  return (
    <div
      ref={ref}
      data-layout="ranking"
      className={`flex h-full flex-col justify-center gap-6 short:flex-row short:items-center ${alignClass(theme)}`}
    >
      <div className="flex flex-col gap-2 short:flex-1">
        <MissingNote slide={slide} show={showMissing} />
        <TextBlock slide={slide} />
      </div>
      <ol className="flex w-full flex-col gap-4 text-left short:flex-[1.4] short:gap-2">
        {(slide.rows ?? []).map((row, i) => (
          <li key={`${i}:${row.name}`} data-row className="flex flex-col gap-2 short:gap-1">
            <div className="flex items-baseline gap-3">
              <span className="type-label-s w-4 shrink-0 text-text-low">{i + 1}</span>
              <span className="type-title-s min-w-0 flex-1 truncate text-text-hi">{row.name}</span>
              <span className="type-display-xs shrink-0 text-text-hi">
                {row.spoken ? (
                  <>
                    <span className="sr-only">{row.spoken}</span>
                    <span aria-hidden="true">{row.valueText}</span>
                  </>
                ) : (
                  row.valueText
                )}
              </span>
            </div>
            {/* The bar is a quantity: it grows from the left (W7) */}
            <span aria-hidden="true" className="block pl-7">
              <span
                data-bar
                data-scale={row.ratio}
                className="block h-2 origin-left rounded-full bg-primary-60"
                style={{ transform: `scaleX(${row.ratio})` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
