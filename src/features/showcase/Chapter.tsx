import { useRef, useState, type ReactNode } from 'react'
import { Button } from '../../components/Button'
import { handleJump, headingId } from './chapterJump'
import { CHAPTERS_TOGGLE_ID } from './ChapterMenu'
import { chapterNumber, type ChapterInfo } from './chapters'
import { useStageReset } from './useStageReset'

interface ChapterProps {
  chapter: ChapterInfo
  index: number
  onBackToList: () => void
  /** The stage can be played again from the start: shows RESET. */
  resettable?: boolean
  /** The content brings its own cards: no stage card around it. */
  bare?: boolean
  children?: ReactNode
}

/**
 * One chapter: kicker, display heading, a few lines of text, then the stage card (spec 20 §6.3).
 * The heading is the focus target of chapter jumps. One column; side by side only on the
 * expanded tier, because a medium frame leaves the text too little room.
 */
export function Chapter({ chapter, index, onBackToList, resettable = false, bare = false, children }: ChapterProps) {
  const split = chapter.layout === 'split'
  // RESET mounts the stage again, so it starts from its first state
  const [version, setVersion] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const reset = useStageReset(stageRef, () => setVersion((n) => n + 1))

  return (
    <section
      id={chapter.id}
      data-chapter=""
      aria-labelledby={headingId(chapter.id)}
      className="mt-[var(--section-gap)] flex scroll-mt-[max(env(safe-area-inset-top),var(--page-top))] flex-col gap-2"
    >
      <div
        className={
          split
            ? 'flex flex-col gap-4 expanded:grid expanded:grid-cols-[minmax(0,1fr)_var(--stage-col)] expanded:items-start expanded:gap-8'
            : 'flex flex-col gap-4'
        }
      >
        <div data-reveal="text" className="flex min-w-0 max-w-[var(--measure)] flex-col gap-3">
          <p className="type-label text-text-mid">
            {chapterNumber(index)} · {chapter.title}
          </p>
          <h2 id={headingId(chapter.id)} tabIndex={-1} className="type-display-m text-balance text-text-hi">
            {chapter.heading}
          </h2>
          {chapter.text ? <p className="type-body-m text-text-mid">{chapter.text}</p> : null}
          {chapter.builtWith ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="type-label-s text-text-low">BUILT WITH</p>
              <ul className="contents">
                {chapter.builtWith.map((item) => (
                  <li key={item} className="type-body-s rounded-s bg-surface-1 px-2 py-1 text-text-mid">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        {/* The stage card. Capped on phones and tablets; the dashboard and the text chapters use the full width */}
        <div
          data-reveal="stage"
          className={`w-full min-w-0 ${bare ? '@container' : 'min-h-40 rounded-l bg-surface-1 p-[var(--card-pad)]'} ${split ? 'max-w-[var(--column-max)]' : ''}`}
        >
          <div ref={stageRef}>
            <div key={version}>{children}</div>
          </div>
        </div>
      </div>
      {/* On expanded the row sits under the stage column, not under the text */}
      <div className={`flex items-center justify-between gap-3 ${split ? 'expanded:ml-auto expanded:w-(--stage-col)' : ''} ${resettable ? '' : 'expanded:hidden'}`}>
        {resettable ? (
          <Button variant="ghost" size="s" className="-ml-3" onClick={reset}>
            Reset
          </Button>
        ) : null}
        {/* The rail does this job on expanded */}
        <a
          href={`#${CHAPTERS_TOGGLE_ID}`}
          onClick={(event) => handleJump(event, onBackToList)}
          className="type-body-s ml-auto inline-flex min-h-12 items-center text-text-low underline underline-offset-4 hover:text-text-hi expanded:hidden"
        >
          <span aria-hidden="true">↑&nbsp;</span>Chapters
        </a>
      </div>
    </section>
  )
}
