import type { ReactNode } from 'react'
import { handleJump, headingId } from './chapterJump'
import { CHAPTERS_TOGGLE_ID } from './ChapterMenu'
import { chapterNumber, type ChapterInfo } from './chapters'

/**
 * One chapter: kicker, display heading, a few lines of text, then the stage card (spec 20 §6.3).
 * The heading is the focus target of chapter jumps. Side by side from a 720 px frame (the container
 * is set by the page), with the wider stage of the expanded tier.
 */
export function Chapter({ chapter, index, onBackToList, children }: { chapter: ChapterInfo; index: number; onBackToList: () => void; children?: ReactNode }) {
  const split = chapter.layout === 'split'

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
            ? 'flex flex-col gap-4 @min-[45rem]:grid @min-[45rem]:grid-cols-[minmax(0,1fr)_25rem] @min-[45rem]:items-start @min-[45rem]:gap-8 expanded:@min-[45rem]:grid-cols-[minmax(0,1fr)_27.5rem]'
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
          className={`min-h-40 w-full min-w-0 rounded-l bg-surface-1 p-[var(--card-pad)] ${split ? 'max-w-[var(--column-max)]' : ''}`}
        >
          {children}
        </div>
      </div>
      {/* The rail does this job on expanded */}
      <a
        href={`#${CHAPTERS_TOGGLE_ID}`}
        onClick={(event) => handleJump(event, onBackToList)}
        className="type-body-s inline-flex min-h-12 items-center self-end text-text-low underline underline-offset-4 hover:text-text-hi expanded:hidden"
      >
        <span aria-hidden="true">↑&nbsp;</span>Chapters
      </a>
    </section>
  )
}
