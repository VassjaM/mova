import { Button } from '../../../components/Button'
import { alignClass } from './align'
import { MissingNote, Subtitle, Title } from './parts'
import type { LayoutProps } from './types'

export function Outro({ slide, theme, showMissing, onReplay, onDone }: LayoutProps) {
  const tiles = slide.tiles ?? []
  return (
    <div data-layout="outro" className={`flex h-full flex-col justify-center gap-6 ${alignClass(theme)}`}>
      <MissingNote slide={slide} show={showMissing} />
      <Title>{slide.title}</Title>
      {tiles.length > 0 ? (
        <ul className="grid w-full grid-cols-2 gap-3 text-left">
          {tiles.map((tile) => (
            <li key={tile.label} data-tile className="rounded-m bg-surface-1 p-4">
              <p data-tile-number className="type-display-m text-text-hi">
                {tile.text}
              </p>
              <p className="type-label-s text-text-mid">{tile.label}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <Subtitle>{slide.subtitle}</Subtitle>
      {/* The only chalk-filled button in the player. The slide itself ignores pointers, so the buttons opt in */}
      <div data-outro-buttons className="pointer-events-auto flex gap-3">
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
