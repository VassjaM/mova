import { ButtonLink } from '../../components/ButtonLink'
import { ChapterMenu } from './ChapterMenu'
import { useOpenMovaPath } from './useOpenMovaPath'

/** Compact and medium header; the rail replaces it on expanded. Not sticky. */
export function ShowcaseHeader({ listOpen, onListOpenChange }: { listOpen: boolean; onListOpenChange: (open: boolean) => void }) {
  const openPath = useOpenMovaPath()

  return (
    <header className="px-safe pt-safe expanded:hidden">
      {/* On a phone CHAPTERS takes its own row: all three do not fit side by side. Hero.tsx counts these rows */}
      <div className="relative flex flex-wrap items-center gap-x-2">
        <p className="type-label mr-auto flex min-h-(--header-row) items-center text-text-mid">MOVA · Showcase</p>
        {/* Negative margins: a ghost button has no fill, so its text sits near the page edge (the focus ring still fits) */}
        <ButtonLink to={openPath} variant="ghost" size="s" className="-mr-3">
          Open MOVA
        </ButtonLink>
        <div className="-ml-3 flex min-h-(--header-row) basis-full items-center medium:-mr-3 medium:ml-3 medium:basis-auto">
          <ChapterMenu open={listOpen} onOpenChange={onListOpenChange} />
        </div>
      </div>
    </header>
  )
}
