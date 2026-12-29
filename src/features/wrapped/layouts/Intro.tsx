import { Avatar } from '../../../components/Avatar'
import { fitClass } from '../fit'
import { alignClass } from './align'
import { MissingNote, Subtitle } from './parts'
import type { LayoutProps } from './types'
import { useEntrance } from './useEntrance'

/** The last word gets its own line, fitted: "Your 2026" becomes "Your" and "2026". */
function splitLast(title: string): [string, string] {
  const at = title.lastIndexOf(' ')
  return at === -1 ? ['', title] : [title.slice(0, at), title.slice(at + 1)]
}

export function Intro(props: LayoutProps) {
  const { slide, theme, avatarName, showMissing } = props
  const ref = useEntrance(props)
  const [prefix, last] = splitLast(slide.title)
  return (
    <div
      ref={ref}
      data-layout="intro"
      className={`flex h-full flex-col justify-center gap-6 short:flex-row short:items-center ${alignClass(theme)}`}
    >
      <div className="flex flex-col gap-6 short:flex-1 short:gap-3">
        <MissingNote slide={slide} show={showMissing} />
        <div data-intro-avatar>
          <Avatar username={avatarName} size="l" />
        </div>
        <p data-intro-label className="type-label text-text-mid">
          WRAPPED
        </p>
        {/* Editions with chapters (2027 on) keep the two lines apart; 2026 stays as released */}
        <h2 data-w="title" className="flex flex-col text-text-hi in-data-[chapter]:gap-3">
          {prefix ? (
            <span data-intro-chars className="type-display-m">
              {prefix}
            </span>
          ) : null}
          <span data-intro-chars className={fitClass(last.length)}>
            {last}
          </span>
        </h2>
      </div>
      <div className="short:flex-1">
        <Subtitle>{slide.subtitle}</Subtitle>
      </div>
    </div>
  )
}
