import { useShell } from '../../app/ShellContext'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { nameOf } from '../auth/profileCache'
import { useSignedIn } from '../auth/useAuth'
import { ME_ROWS, MUSCLE_CHIPS } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/** Me panel (spec 02 §7.3, spec 05 §9.5): the real profile on top, placeholder content below. */
export function MePanel() {
  const { openSheet } = useShell()
  const { profile } = useSignedIn()

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--stack-gap)]">
        <header className="flex flex-col items-start gap-3 medium:flex-row medium:items-end medium:gap-6">
          <Avatar username={profile.username} size="xl" />
          <div className="min-w-0">
            <h1
              id="title-me"
              tabIndex={-1}
              className="type-display-title text-text-hi [overflow-wrap:anywhere] [text-wrap:balance]"
            >
              {nameOf(profile)}
            </h1>
            <p className="type-label text-text-mid">@{profile.username}</p>
          </div>
        </header>

        {/* Nested horizontal scroller on phones (opts out of the pager); the chips wrap on wide screens */}
        <div
          data-pager-ignore
          className="-mx-[var(--page-x)] flex gap-2 overflow-x-auto px-[var(--page-x)] py-1 medium:mx-0 medium:flex-wrap medium:overflow-visible medium:px-0"
        >
          {MUSCLE_CHIPS.map((chip) => (
            <Button key={chip} variant="secondary" size="s">
              {chip}
            </Button>
          ))}
        </div>

        <div className="card-grid">
          <Card pressable onClick={() => openSheet('profile')}>
            <span className="type-title-s block text-text-hi">Profile</span>
          </Card>
          {profile.role === 'admin' ? (
            <Card pressable onClick={() => openSheet('invites')}>
              <span className="type-title-s block text-text-hi">Invites</span>
            </Card>
          ) : null}
          {ME_ROWS.map((row) => (
            <Card key={row.param} pressable onClick={() => openSheet('demo', row.param)}>
              <span className="type-title-s block text-text-hi">{row.title}</span>
            </Card>
          ))}
        </div>
        <Filler count={10} />
      </div>
    </div>
  )
}
