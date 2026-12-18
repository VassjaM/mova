import { useShell } from '../../app/ShellContext'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { nameOf } from '../auth/profileCache'
import { useSignedIn } from '../auth/useAuth'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { currentEntry, formatKg, useBodyWeightLog } from '../profile/bodyWeight'
import { StatsDashboard } from '../stats/StatsDashboard'
import { splitOf } from '../routines/next'
import { useRoutines } from '../routines/useRoutines'
import { ExerciseList } from '../progress/ExerciseList'
import { dayMonth, weekStartOf } from '../workouts/week'
import { useToday } from '../workouts/useToday'

/** Me panel (spec 07 §4.3): header, cards, then the exercises with their progress. */
export function MePanel() {
  const { openSheet } = useShell()
  const { profile, userId } = useSignedIn()
  const today = useToday()
  const goal = useWeeklyGoal(userId).goalOf(weekStartOf(today))
  const { routines, next } = useRoutines(userId, { refresh: false })
  const split = splitOf(routines)
  const weight = currentEntry(useBodyWeightLog(userId).entries)

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--section-gap)]">
        <header className="flex flex-col items-start gap-3 medium:flex-row medium:items-end medium:gap-6">
          <Avatar username={profile.username} size="xl" />
          <div className="min-w-0">
            <h1 id="title-me" tabIndex={-1} className="type-display-title text-text-hi [overflow-wrap:anywhere] [text-wrap:balance]">
              {nameOf(profile)}
            </h1>
            <p className="type-label text-text-mid">@{profile.username}</p>
          </div>
        </header>

        <StatsDashboard />

        <div className="card-grid">
          <Card pressable onClick={() => openSheet('profile')}>
            <span className="type-title-s block text-text-hi">Profile</span>
          </Card>
          <Card pressable onClick={() => openSheet('goal')}>
            <span className="type-title-s block text-text-hi">Weekly goal</span>
            <span className="type-body-s block text-text-low">{goal === null ? 'Not set' : `${goal} a week, every week`}</span>
          </Card>
          <Card pressable onClick={() => openSheet('routines')}>
            <span className="type-title-s block text-text-hi">Routines</span>
            <span className="type-body-s block text-text-low">{routinesMeta(routines.length, split.map((r) => r.name), next?.name ?? null)}</span>
          </Card>
          <Card pressable onClick={() => openSheet('body-weight')}>
            <span className="type-title-s block text-text-hi">Body weight</span>
            <span className="type-body-s block text-text-low">{weight ? `${formatKg(weight.kg)} kg · since ${dayMonth(weight.measuredOn)}` : 'Not set'}</span>
          </Card>
          {profile.role === 'admin' ? (
            <Card pressable onClick={() => openSheet('invites')}>
              <span className="type-title-s block text-text-hi">Invites</span>
            </Card>
          ) : null}
        </div>

        <ExerciseList userId={userId} />
      </div>
    </div>
  )
}

/** "Optional · Push / Pull / Legs" or "Optional · 4 routines" (spec 07 §4.3). */
function routinesMeta(count: number, splitNames: string[], nextName: string | null): string {
  if (count === 0) return "Optional · saved exercise lists"
  if (splitNames.length > 0) return `Optional · ${splitNames.slice(0, 3).join(" / ")}${splitNames.length > 3 ? "…" : ""}${nextName ? ` · next: ${nextName}` : ""}`
  return `Optional · ${count} ${count === 1 ? "routine" : "routines"}`
}
