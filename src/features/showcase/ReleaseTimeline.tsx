import { useState } from 'react'
import { Button } from '../../components/Button'
import { dayMonth } from '../workouts/week'
import { FACTS } from './facts'

const SHOWN = 5
const LIST_ID = 'release-timeline'

/** Releases, newest first; the older ones open on demand (spec 20 §6.12). */
export function ReleaseTimeline() {
  const [all, setAll] = useState(false)
  const releases = all ? FACTS.releases : FACTS.releases.slice(0, SHOWN)

  return (
    <div className="flex flex-col gap-2">
      <h3 className="type-label text-text-mid">Releases</h3>
      <ol id={LIST_ID} className="flex flex-col">
        {releases.map((release) => (
          <li key={release.version} className="flex gap-4 border-t border-line py-3">
            <p className="type-label tabular w-14 shrink-0 text-text-hi">{release.version}</p>
            <div className="min-w-0">
              <p className="type-body-s text-text-mid">{release.line}</p>
              <p className="type-body-s tabular text-text-low">
                {dayMonth(release.date)} {release.date.slice(0, 4)}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="ghost" size="s" className="-ml-3 self-start" aria-expanded={all} aria-controls={LIST_ID} onClick={() => setAll(!all)}>
        {all ? 'Show fewer' : 'Show all'}
      </Button>
    </div>
  )
}
