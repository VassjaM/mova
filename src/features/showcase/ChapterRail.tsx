import { ButtonLink } from '../../components/ButtonLink'
import { ChapterLinks } from './ChapterLinks'
import { jumpToChapter } from './chapterJump'
import { useCurrentChapter } from './useCurrentChapter'
import { useOpenMovaPath } from './useOpenMovaPath'

/** Expanded tier: header and chapter navigation in one sticky column (spec 20 §6.0). */
export function ChapterRail() {
  const current = useCurrentChapter()
  const openPath = useOpenMovaPath()

  return (
    <nav aria-label="Chapters" className="sticky top-0 hidden h-svh flex-col gap-4 overflow-y-auto border-r border-line px-3 py-[var(--page-top)] expanded:flex">
      <p className="type-label px-3 text-text-mid">MOVA · Showcase</p>
      <ChapterLinks current={current} onSelect={jumpToChapter} />
      <div className="mt-auto flex flex-col items-start gap-3 px-3">
        <ButtonLink to={openPath} variant="secondary" size="s">
          Open MOVA
        </ButtonLink>
        <p className="type-body-s text-text-low">All data on this page is made up.</p>
      </div>
    </nav>
  )
}
