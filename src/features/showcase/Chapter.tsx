import { useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease } from '../../lib/motion'
import { handleJump, headingId } from './chapterJump'
import { CHAPTERS_TOGGLE_ID } from './ChapterMenu'
import { chapterNumber, type ChapterInfo } from './chapters'

interface ChapterProps {
  chapter: ChapterInfo
  index: number
  onBackToList: () => void
  /** The stage can be played again from the start: shows RESET. */
  resettable?: boolean
  children?: ReactNode
}

/**
 * One chapter: kicker, display heading, a few lines of text, then the stage card (spec 20 §6.3).
 * The heading is the focus target of chapter jumps. One column; side by side only on the
 * expanded tier, because a medium frame leaves the text too little room.
 */
export function Chapter({ chapter, index, onBackToList, resettable = false, children }: ChapterProps) {
  const split = chapter.layout === 'split'
  // RESET mounts the stage again, so it starts from its first state
  const [version, setVersion] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const { contextSafe } = useGSAP({ scope: stageRef })

  // SC4: the stage fades out, starts over and fades back in; instant with reduced motion
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in the click handler
  const reset = contextSafe(() => {
    const body = stageRef.current
    const restart = () => setVersion((n) => n + 1)
    if (reduced || !body) return restart()
    const fade = { duration: duration.fast, ease: ease.snappy, overwrite: true }
    gsap.to(body, {
      ...fade,
      opacity: 0,
      onComplete: contextSafe(() => {
        restart()
        gsap.to(body, { ...fade, opacity: 1, clearProps: 'opacity' })
      }),
    })
  })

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
            ? 'flex flex-col gap-4 expanded:grid expanded:grid-cols-[minmax(0,1fr)_27.5rem] expanded:items-start expanded:gap-8'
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
          <div ref={stageRef}>
            <div key={version}>{children}</div>
          </div>
        </div>
      </div>
      {/* On expanded the row sits under the stage column, not under the text */}
      <div className={`flex items-center justify-between gap-3 ${split ? 'expanded:ml-auto expanded:w-[27.5rem]' : ''} ${resettable ? '' : 'expanded:hidden'}`}>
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
