import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { ChapterLinks } from './ChapterLinks'
import { jumpToChapter } from './chapterJump'
import { useListMotion } from './showcaseMotion'

export const CHAPTERS_TOGGLE_ID = 'chapters-toggle'

/**
 * Compact and medium: CHAPTERS opens an in-page list (not a sheet). It floats over the page, so closing it
 * never moves the chapter being scrolled to. Positioned against the header row around it.
 */
export function ChapterMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const listRef = useRef<HTMLElement>(null)
  // Stays mounted through the exit
  const [rendered, setRendered] = useState(open)
  if (open && !rendered) setRendered(true)
  useListMotion(listRef, open, () => setRendered(false))

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      onOpenChange(false)
      document.getElementById(CHAPTERS_TOGGLE_ID)?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const select = (id: string) => {
    onOpenChange(false)
    jumpToChapter(id)
  }

  return (
    <>
      <Button id={CHAPTERS_TOGGLE_ID} variant="ghost" size="s" aria-expanded={open} aria-controls={rendered ? 'chapter-list' : undefined} onClick={() => onOpenChange(!open)}>
        Chapters <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </Button>
      {rendered ? (
        <nav
          ref={listRef}
          id="chapter-list"
          aria-label="Chapters"
          inert={!open}
          className="absolute top-full right-0 z-[var(--z-sticky)] w-full max-w-[var(--column-max)] rounded-l border border-line bg-surface-1 p-2"
        >
          <ChapterLinks onSelect={select} />
        </nav>
      ) : null}
    </>
  )
}
