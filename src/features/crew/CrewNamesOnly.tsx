import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { LivingBlob } from '../../components/LivingBlob'
import { displayName, type CrewRow } from './crew'

interface Props {
  /** Everyone, already alphabetical (recency would leak, spec 08 N2). */
  rows: readonly CrewRow[]
  onOpenSelf: () => void
  onSettings: () => void
}

/** What a member who does not share sees: names and avatars only (spec 08 §4.5, reciprocity). */
export function CrewNamesOnly({ rows, onOpenSelf, onSettings }: Props) {
  return (
    <>
      <Card className="medium:max-w-(--measure)">
        <section aria-labelledby="crew-locked-title" className="flex flex-col items-start gap-3">
          <h2 id="crew-locked-title" className="type-label text-text-mid">
            YOU'RE NOT SHARING
          </h2>
          <p className="type-body-m text-text-hi">You don't see the crew's training while you keep yours private.</p>
          <Button variant="secondary" size="s" onClick={onSettings}>
            SHARING SETTINGS
          </Button>
        </section>
      </Card>
      <ul className="flex flex-col medium:max-w-(--measure)" data-names-only>
        {rows.map((row) => (
          <li key={row.user_id}>
            {row.is_me ? (
              <button type="button" onClick={onOpenSelf} aria-label="You. Open what your crew sees" className="pressable row-hover flex min-h-14 w-full items-center gap-3 rounded-m px-1 text-left">
                <LivingBlob username={row.username} size="s" ring panel="crew" own playList="names" />
                <span className="type-body-m min-w-0 truncate text-text-hi">{displayName(row)}</span>
                <span className="type-label-s shrink-0 text-text-mid">YOU</span>
              </button>
            ) : (
              <div className="flex min-h-14 items-center gap-3 px-1">
                <LivingBlob username={row.username} size="s" panel="crew" playList="names" />
                <span className="type-body-m min-w-0 truncate text-text-hi">{displayName(row)}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
