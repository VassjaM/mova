import { useEffect, useState } from 'react'
import { CHAPTERS } from './chapters'

/** A chapter is current once its top has passed this share of the window height. */
const READING_LINE = 0.25

function currentChapter(): string | null {
  const last = CHAPTERS[CHAPTERS.length - 1]!.id
  // At the very end the last chapters can no longer reach the reading line
  if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1) return last
  const line = window.innerHeight * READING_LINE
  return CHAPTERS.findLast(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line)?.id ?? null
}

/** The chapter being read, for the rail (SC6); null above the first one. */
export function useCurrentChapter(): string | null {
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      // One measurement per frame, however often scroll fires
      frame ||= requestAnimationFrame(() => {
        frame = 0
        setCurrent(currentChapter())
      })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return current
}
