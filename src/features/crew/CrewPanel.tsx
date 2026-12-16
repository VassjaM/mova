import { useShell } from '../../app/ShellContext'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { CREW } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/** Placeholder content of the Crew panel (spec 02 §7.2). Alphabetical, no ranking. */
export function CrewPanel() {
  const { openSheet } = useShell()

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--stack-gap)]">
        <header>
          <h1 id="title-crew" tabIndex={-1} className="type-display-title text-text-hi">
            CREW
          </h1>
          <p className="type-body-m text-text-mid">Placeholder. The dashboard comes in phase 6.</p>
        </header>

        <div className="card-grid">
          {CREW.map((member) => (
            <Card key={member.username} pressable compact onClick={() => openSheet('demo', member.username)}>
              <span className="flex items-center gap-4">
                <Avatar username={member.username} size="m" />
                <span className="flex flex-col">
                  <span className="type-title-s text-text-hi">{member.displayName}</span>
                  <span className="type-label text-text-mid">3 WORKOUTS THIS WEEK</span>
                </span>
              </span>
            </Card>
          ))}
        </div>
        <Filler count={8} />
      </div>
    </div>
  )
}
