import { Button } from '../../../components/Button'
import { alignClass } from './align'
import { MissingNote, Subtitle, Title } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

export function Outro(props: LayoutProps) {
  const { slide, theme, showMissing, onReplay, onDone } = props
  const ref = useEntrance(props)
  const tiles = slide.tiles ?? []
  return (
    // Landscape phone: title and buttons side by side, the four tiles in one row below
    <div
      ref={ref}
      data-layout="outro"
      className={`flex h-full flex-col justify-center gap-6 short:grid short:grid-cols-2 short:content-center short:items-center short:gap-x-6 short:gap-y-3 ${alignClass(theme)}`}
    >
      <div className="short:col-start-1 short:row-start-1">
        <MissingNote slide={slide} show={showMissing} />
        <Title>{slide.title}</Title>
      </div>
      {tiles.length > 0 ? (
        <ul className="grid w-full grid-cols-2 gap-3 text-left short:col-span-2 short:row-start-2 short:grid-cols-4 short:gap-2">
          {tiles.map((tile) => (
            <li key={tile.label} data-tile className="rounded-m bg-surface-1 p-4 short:p-3">
              {tile.spoken ? <span className="sr-only">{tile.spoken}</span> : null}
              <p
                data-tile-number
                data-raw={tile.raw}
                data-format={tile.format}
                data-suffix={tile.suffix}
                aria-hidden={tile.spoken ? true : undefined}
                className={`${tile.text.length > 6 ? 'type-display-s' : 'type-display-m'} text-text-hi short:type-display-xs`}
              >
                {tile.text}
              </p>
              <p className="type-label-s text-text-mid">{tile.label}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="short:col-span-2 short:row-start-3">
        <Subtitle>{slide.subtitle}</Subtitle>
      </div>
      {/* The only chalk-filled button in the player. The slide itself ignores pointers, so the buttons opt in */}
      <div data-outro-buttons className="pointer-events-auto flex gap-3 short:col-start-2 short:row-start-1 short:justify-end">
        <Button variant="secondary" size="m" onClick={onReplay}>
          REPLAY
        </Button>
        <Button variant="primary" size="m" onClick={onDone}>
          DONE
        </Button>
      </div>
    </div>
  )
}
