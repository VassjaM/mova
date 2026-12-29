import { handleJump } from './chapterJump'
import { CHAPTERS, chapterNumber } from './chapters'

/** The chapter list, shared by the compact disclosure and the rail. */
export function ChapterLinks({ current, onSelect }: { current?: string | null; onSelect: (id: string) => void }) {
  // The list has no current chapter, so there every entry is bright; the rail marks one by colour only (SC6)
  const colour = (id: string) => (current === undefined || current === id ? 'text-text-hi' : 'text-text-low')

  return (
    <ol className="flex flex-col">
      {CHAPTERS.map((chapter, index) => (
        <li key={chapter.id}>
          <a
            href={`#${chapter.id}`}
            aria-current={current === chapter.id ? 'location' : undefined}
            onClick={(event) => handleJump(event, () => onSelect(chapter.id))}
            className={`type-display-xs flex min-h-12 items-center gap-3 rounded-m px-3 transition-colors hover:bg-surface-2 ${colour(chapter.id)}`}
          >
            <span className="tabular">{chapterNumber(index)}</span>
            {chapter.title}
          </a>
        </li>
      ))}
    </ol>
  )
}
