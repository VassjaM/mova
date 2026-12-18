import { useShell } from '../../app/ShellContext'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { nameOf } from '../auth/profileCache'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { currentEntry, formatKg, useBodyWeightLog } from '../profile/bodyWeight'
import { shortDate } from '../workouts/week'
import { weekStartOf } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { useSignedIn } from '../auth/useAuth'
import { ME_ROWS } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/** Me panel (spec 02 §7.3, spec 05 §9.5): the real profile on top, placeholder content below. */
export function MePanel() {
  const { openSheet } = useShell()
  const { profile, userId } = useSignedIn()
  const goals = useWeeklyGoal(userId)
  const weight = currentEntry(useBodyWeightLog(userId).entries)
  const goal = goals.goalOf(weekStartOf(useToday()))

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

        <div className="card-grid">
          <Card pressable onClick={() => openSheet('profile')}>
            <span className="type-title-s block text-text-hi">Profile</span>
          </Card>
          <Card pressable onClick={() => openSheet('goal')}>
            <span className="type-title-s block text-text-hi">Weekly goal</span>
            <span className="type-body-s block text-text-low">{goal === null ? 'Not set' : `${goal} a week, every week`}</span>
          </Card>
          <Card pressable onClick={() => openSheet('body-weight')}>
            <span className="type-title-s block text-text-hi">Body weight</span>
            <span className="type-body-s block text-text-low">
              {weight ? `${formatKg(weight.kg)} kg · since ${shortDate(weight.measuredOn).slice(4, -0)}` : 'Not set'}
            </span>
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
