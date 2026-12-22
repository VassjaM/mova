import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { NEVER_SHARED, SHARED_ITEMS } from './crew'

/** One-time "what your crew sees" card for sharing members (spec 08 §4.1.4). */
export function CrewIntroCard({ onDismiss, onSettings }: { onDismiss: () => void; onSettings: () => void }) {
  return (
    <Card>
      <section aria-labelledby="crew-intro-title" className="flex flex-col gap-3">
        <h2 id="crew-intro-title" className="type-label text-text-mid">
          WHAT YOUR CREW SEES
        </h2>
        <ul className="flex flex-col gap-1">
          {SHARED_ITEMS.map((item) => (
            <li key={item} className="type-body-m text-text-hi">
              {item}
            </li>
          ))}
        </ul>
        <p className="type-body-m text-text-mid">{NEVER_SHARED}</p>
        <p className="type-body-m text-text-mid">You can stop sharing in Settings. Then you see only names here too.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="s" onClick={onDismiss}>
            GOT IT
          </Button>
          <Button variant="ghost" size="s" onClick={onSettings}>
            SHARING SETTINGS
          </Button>
        </div>
      </section>
    </Card>
  )
}
