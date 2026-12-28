import type { CSSProperties } from 'react'
import { RollingNumber } from '../../../components/RollingNumber'
import type { Tile } from '../browse'

interface Props {
  tiles: Tile[]
  /** Picker: pick badges and exercise counts. Browse (Exercises sheet): "n TRAINED" under the label. */
  mode: 'picker' | 'browse'
  /** First activities of the CARDIO box, e.g. "Running · Walking · Hiking · +7". */
  cardioPreview?: string
  onOpen: (tile: Tile) => void
  /** Exercises sheet: the full-width YOURS box after the last group (spec 18 §6.2.1). */
  yours?: { count: number; line: string; archived: number; onOpen: () => void }
}

/** The group boxes (spec 13 §6.1.4): all groups at once, fixed order, no sideways scrolling. */
export function GroupGrid({ tiles, mode, cardioPreview, onOpen, yours }: Props) {
  return (
    <section aria-label="Muscle groups">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-(--stack-gap) medium:[container-type:inline-size]">
        {tiles.map((tile) => {
          const noun = tile.count === 1 ? 'exercise' : 'exercises'
          const label = `${tile.label}, ${tile.count} ${noun}${mode === 'picker' && tile.picked > 0 ? `, ${tile.picked} picked` : ''}${mode === 'browse' && tile.trained > 0 ? `, ${tile.trained} trained` : ''}`
          return (
            <li
              key={tile.key}
              className={tile.wide ? 'col-span-full' : tile.spanFull ? 'col-span-full' : ''}
              data-span-full={!tile.wide && tile.spanFull ? '' : undefined}
            >
              <button
                type="button"
                data-browse-id={tile.key}
                aria-label={label}
                onClick={() => onOpen(tile)}
                style={{ '--press-scale': 0.98 } as CSSProperties}
                className={`pressable flex w-full items-center justify-between gap-3 rounded-l bg-surface-2 px-(--card-pad-compact) py-3 text-left hover:bg-surface-3 active:bg-surface-3 ${tile.wide ? 'min-h-18' : 'min-h-16'}`}
              >
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="type-display-xs text-text-hi [overflow-wrap:anywhere]">{tile.label}</span>
                  {tile.wide && mode === 'picker' && cardioPreview ? <span className="type-body-s text-text-low">{cardioPreview}</span> : null}
                  {mode === 'browse' && tile.trained > 0 ? <span className="type-label-s text-text-low">{tile.trained} TRAINED</span> : null}
                </span>
                <span className="flex w-6 shrink-0 flex-col items-center gap-0.5">
                  {/* V2: always in the DOM, fades and scales (opacity only with reduced motion, index.css). A reserved 24 px slot above the count, so the label never shifts or gets covered */}
                  {mode === 'picker' ? (
                    <span
                      aria-hidden="true"
                      className={`type-label grid size-6 place-items-center rounded-full bg-primary text-primary-ink transition-[opacity,transform] duration-(--dur-fast) ease-snappy ${
                        tile.picked > 0 ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
                      }`}
                    >
                      {tile.picked > 0 ? <RollingNumber value={tile.picked} /> : null}
                    </span>
                  ) : null}
                  <span className={`type-label ${tile.count === 0 ? 'text-text-low' : 'text-text-mid'}`}>{tile.count}</span>
                </span>
              </button>
            </li>
          )
        })}
        {yours ? (
          <li className="col-span-full">
            <button
              type="button"
              data-browse-id="yours"
              aria-label={`Your exercises, ${yours.count}${yours.archived > 0 ? `, ${yours.archived} archived` : ''}`}
              onClick={yours.onOpen}
              style={{ '--press-scale': 0.98 } as CSSProperties}
              className="pressable flex min-h-18 w-full items-center justify-between gap-3 rounded-l bg-surface-2 px-(--card-pad-compact) py-3 text-left hover:bg-surface-3 active:bg-surface-3"
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="type-display-xs text-text-hi">YOURS</span>
                <span className="type-body-s truncate text-text-low">{yours.line}</span>
              </span>
              <span className="flex w-6 shrink-0 flex-col items-center">
                <span className={`type-label ${yours.count === 0 ? 'text-text-low' : 'text-text-mid'}`}>{yours.count}</span>
              </span>
            </button>
          </li>
        ) : null}
      </ul>
    </section>
  )
}
