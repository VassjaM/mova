import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { markAppReady } from '../../app/splash'
import { AppGallery } from './AppGallery'
import { BuiltStage } from './BuiltStage'
import { Chapter } from './Chapter'
import { handleJump, headingId, jumpToChapter, scrollBehavior } from './chapterJump'
import { CHAPTERS_TOGGLE_ID } from './ChapterMenu'
import { ChapterRail } from './ChapterRail'
import { CHAPTERS } from './chapters'
import { DashboardStage } from './dashboard/DashboardStage'
import { DesignStrip } from './DesignStrip'
import { CrewStage } from './CrewStage'
import { GoalStage } from './GoalStage'
import { Hero } from './Hero'
import { HoodStage } from './HoodStage'
import { LogSetStage } from './LogSetStage'
import { ProgressStage } from './ProgressStage'
import { ShowcaseFooter } from './ShowcaseFooter'
import { ShowcaseHeader } from './ShowcaseHeader'
import { useChapterReveal } from './showcaseMotion'

/** The stage of each chapter that has one, and whether RESET applies to it. */
const STAGES: Partial<Record<string, { stage: ReactNode; resettable?: boolean; bare?: boolean }>> = {
  log: { stage: <LogSetStage />, resettable: true },
  // Its own button turns into RESET
  goal: { stage: <GoalStage /> },
  training: { stage: <DashboardStage /> },
  crew: { stage: <CrewStage /> },
  progress: { stage: <ProgressStage /> },
  app: { stage: <AppGallery />, bare: true },
  hood: {
    stage: (
      <div className="flex flex-col gap-2">
        <HoodStage />
        <DesignStrip />
      </div>
    ),
    bare: true,
  },
  built: { stage: <BuiltStage />, bare: true },
}

/**
 * Public showcase (spec 20). Outside the shell, with made-up data only: it never calls Supabase,
 * never writes storage and reads just the auth status (showcase.guard.test.ts).
 */
export default function ShowcasePage() {
  const mainRef = useRef<HTMLElement>(null)
  const [listOpen, setListOpen] = useState(false)
  useChapterReveal(mainRef)

  useEffect(() => {
    document.title = 'MOVA · Showcase'
    markAppReady()
  }, [])

  // The router keeps the scroll position: open at the top (or at the chapter the address names),
  // and leave the next page at its top too
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    const chapter = CHAPTERS.find(({ id }) => `#${id}` === window.location.hash)
    let frame = 0
    if (chapter) {
      // Two frames: stages that measure themselves have their height by then
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => document.getElementById(chapter.id)?.scrollIntoView({ block: 'start' }))
      })
    }
    return () => {
      cancelAnimationFrame(frame)
      window.scrollTo(0, 0)
    }
  }, [])

  // ↑ CHAPTERS: back to the top with the list open
  const backToList = () => {
    setListOpen(true)
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
    document.getElementById(CHAPTERS_TOGGLE_ID)?.focus({ preventScroll: true })
  }

  const first = CHAPTERS[0]!.id

  return (
    // Two sizes used in more than one place: the stage column beside a chapter's text, and one row of the header
    <div className="[--header-row:3rem] [--stage-col:27.5rem] expanded:grid expanded:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]">
      {/* First in the tab order, visible only while focused */}
      <a
        href={`#${headingId(first)}`}
        onClick={(event) => handleJump(event, () => jumpToChapter(first))}
        className="type-button sr-only z-[var(--z-toast)] rounded-m bg-surface-2 px-4 py-3 text-text-hi focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to chapters
      </a>
      <ChapterRail />
      <div className="mx-auto w-full min-w-0 max-w-[var(--content-max)]">
        <ShowcaseHeader listOpen={listOpen} onListOpenChange={setListOpen} />
        <main ref={mainRef} className="px-safe">
          <Hero />
          {CHAPTERS.map((chapter, index) => (
            <Chapter key={chapter.id} chapter={chapter} index={index} onBackToList={backToList} resettable={STAGES[chapter.id]?.resettable} bare={STAGES[chapter.id]?.bare}>
              {STAGES[chapter.id]?.stage}
            </Chapter>
          ))}
        </main>
        <ShowcaseFooter />
      </div>
    </div>
  )
}
