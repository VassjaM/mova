/** "The app": screenshots of whole screens in a native scroll-snap row, plus one desktop shot (spec 20 §6.11). */
import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { prefersReducedMotion } from '../../lib/motion'

const FOLDER = '/media/showcase/'

interface Shot {
  file: string
  caption: string
  alt: string
}

const PHONE_SHOTS: readonly Shot[] = [
  { file: 'today.jpg', caption: 'Today', alt: 'Today screen: the weekly goal ring, the last workout and the button to start a new one' },
  { file: 'focus.jpg', caption: 'Workout focus', alt: 'Workout screen focused on one exercise: weight and reps steppers above the hold-to-log button' },
  { file: 'summary.jpg', caption: 'Summary', alt: 'Workout summary: volume, sets and exercises, and the new records of this workout' },
  { file: 'crew.jpg', caption: 'Crew', alt: 'Crew screen: friends with their blobs, each with a ring for their own weekly goal' },
  { file: 'member.jpg', caption: 'Member', alt: 'Sheet of one crew member: weekly goal history and training totals' },
  { file: 'me.jpg', caption: 'Me', alt: 'Me screen: profile blob and training statistics with bar charts' },
  { file: 'exercises.jpg', caption: 'Exercises', alt: 'Exercises sheet: search and muscle group boxes to pick an exercise' },
  { file: 'calendar.jpg', caption: 'Calendar', alt: 'Calendar sheet: a month with the trained days and the weeks that met the goal' },
]

const DESKTOP_SHOT: Shot = { file: 'desktop.jpg', caption: 'On a desktop', alt: 'MOVA on a desktop: sidebar on the left, the Me screen with training statistics in two columns and the setup list on the right' }

/** The box keeps its size whether the image loads or not; a missing one shows its description instead. */
function Picture({ shot, frame }: { shot: Shot; frame: string }) {
  const [missing, setMissing] = useState(false)
  return (
    <div className={`overflow-hidden rounded-l border border-line bg-surface-1 ${frame}`}>
      {missing ? (
        <div role="img" aria-label={shot.alt} className="type-body-s flex size-full items-center justify-center p-4 text-center text-text-low">
          {shot.alt}
        </div>
      ) : (
        <img src={`${FOLDER}${shot.file}`} alt={shot.alt} loading="lazy" decoding="async" onError={() => setMissing(true)} className="size-full object-cover" />
      )}
    </div>
  )
}

export function AppGallery() {
  const rowRef = useRef<HTMLUListElement>(null)
  const [index, setIndex] = useState(0)
  const last = PHONE_SHOTS.length - 1

  /** Distance from one figure to the next. */
  const stepOf = (row: HTMLElement): number => {
    const [first, second] = row.children as unknown as HTMLElement[]
    return second!.offsetLeft - first!.offsetLeft
  }

  const onScroll = () => {
    const row = rowRef.current
    if (!row) return
    // On a wide screen the last figures never reach the left edge: the end of the row counts as the last one
    const atEnd = row.scrollLeft >= row.scrollWidth - row.clientWidth - 1
    setIndex(atEnd ? last : Math.min(last, Math.round(row.scrollLeft / stepOf(row))))
  }

  // SC8: the browser's own smooth scroll; counted from the scroll position, so it works at both ends
  const move = (direction: 1 | -1) => {
    const row = rowRef.current
    if (row) row.scrollBy({ left: direction * stepOf(row), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <div className="flex flex-col gap-4">
      <ul ref={rowRef} onScroll={onScroll} aria-label="Screens of the app" className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain">
        {PHONE_SHOTS.map((shot) => (
          <li key={shot.file} className="w-60 max-w-[75%] shrink-0 snap-start">
            <figure tabIndex={0} className="flex flex-col gap-2 rounded-l">
              <Picture shot={shot} frame="aspect-[390/844]" />
              <figcaption className="type-label text-text-mid">{shot.caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-center gap-3">
        <Button variant="secondary" size="s" aria-label="Previous screen" disabled={index === 0} onClick={() => move(-1)}>
          <span aria-hidden="true">‹</span>
        </Button>
        <p className="type-label tabular text-text-mid">
          {index + 1} / {PHONE_SHOTS.length}
        </p>
        <Button variant="secondary" size="s" aria-label="Next screen" disabled={index === last} onClick={() => move(1)}>
          <span aria-hidden="true">›</span>
        </Button>
      </div>
      <figure className="flex flex-col gap-2">
        <Picture shot={DESKTOP_SHOT} frame="aspect-[1440/900]" />
        <figcaption className="type-label text-text-mid">{DESKTOP_SHOT.caption}</figcaption>
      </figure>
    </div>
  )
}
