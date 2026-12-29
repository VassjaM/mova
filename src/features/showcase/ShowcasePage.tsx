import { useEffect, useLayoutEffect } from 'react'
import { markAppReady } from '../../app/splash'
import { Chapter } from './Chapter'
import { CHAPTERS } from './chapters'
import { ShowcaseHeader } from './ShowcaseHeader'

/**
 * Public showcase (spec 20). Outside the shell, with made-up data only: it never calls Supabase,
 * never writes storage and reads just the auth status (showcase.guard.test.ts).
 */
export default function ShowcasePage() {
  useEffect(() => {
    document.title = 'MOVA · Showcase'
    markAppReady()
  }, [])

  // The router keeps the scroll position: open at the top, and leave the next page at its top too
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    return () => window.scrollTo(0, 0)
  }, [])

  return (
    // The container measures the content frame for the side-by-side chapters
    <div className="@container mx-auto w-full max-w-[var(--content-max)]">
      <ShowcaseHeader />
      <main className="px-safe pb-safe">
        <h1 className="type-display-poster mt-6 text-text-hi">MOVA</h1>
        <p className="type-body-s mt-4 text-text-low">All data on this page is made up.</p>
        {CHAPTERS.map((chapter, index) => (
          <Chapter key={chapter.id} chapter={chapter} index={index} />
        ))}
      </main>
    </div>
  )
}
