import { useEffect, useState, type RefObject } from 'react'

/**
 * Becomes true the first time the element's top passes a line `fromBottom` above the bottom of the window, and stays true.
 * A share of the window, not of the element: a tall stage in a low window (zoom, landscape) could never show
 * that much of itself and would stay hidden for good.
 */
export function useSeen(ref: RefObject<Element | null>, fromBottom: `${number}%`): boolean {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setSeen(true)
      },
      { rootMargin: `0px 0px -${fromBottom} 0px` },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, fromBottom, seen])

  return seen
}
