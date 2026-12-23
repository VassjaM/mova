import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useShell } from '../../app/ShellContext'
import { LivingBlob } from '../../components/LivingBlob'
import { Button } from '../../components/Button'
import { nameOf } from '../auth/profileCache'
import { useSignedIn } from '../auth/useAuth'
import { useOwnMood } from '../blob/useOwnMood'
import { useWeeklyGoal } from '../goals/useWeeklyGoal'
import { currentEntry, formatKg, useBodyWeightLog } from '../profile/bodyWeight'
import { StatsDashboard } from '../stats/StatsDashboard'
import { splitOf } from '../routines/next'
import { useRoutines } from '../routines/useRoutines'
import { ExerciseList } from '../progress/ExerciseList'
import { useRecentWorkouts } from '../workouts/useRecentWorkouts'
import { dayMonth, weekStartOf } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { useStickyFit } from '../../lib/useStickyFit'

const GearIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
)

interface SetupRow {
  key: string
  title: string
  meta: string
  onOpen: () => void
}

/** Me panel (spec 13 §4.3): header with gear, stats, the exercises, SETUP, then SETTINGS. Nothing here animates (V8) except the living blob (spec 16: idle, taps; no entrance). */
export function MePanel() {
  const { openSheet } = useShell()
  const { profile, userId } = useSignedIn()
  const today = useToday()
  const goal = useWeeklyGoal(userId).goalOf(weekStartOf(today))
  const { routines, next } = useRoutines(userId, { refresh: false })
  const split = splitOf(routines)
  const weight = currentEntry(useBodyWeightLog(userId).entries)
  // Same list and same rules as Today, so the blob wears the same face on both tabs
  const mood = useOwnMood(userId, useRecentWorkouts(userId))

  const setup: SetupRow[] = [
    { key: 'goal', title: 'Weekly goal', meta: goal === null ? 'Not set' : `${goal} a week, every week`, onOpen: () => openSheet('goal') },
    { key: 'routines', title: 'Routines', meta: routinesMeta(routines.length, split.map((r) => r.name), next?.name ?? null), onOpen: () => openSheet('routines') },
    { key: 'body-weight', title: 'Body weight', meta: weight ? `${formatKg(weight.kg)} kg · since ${dayMonth(weight.measuredOn)}` : 'Not set', onOpen: () => openSheet('body-weight') },
  ]

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--section-gap)]">
        <header className="relative flex flex-col items-start gap-3 medium:flex-row medium:items-end medium:gap-6">
          <LivingBlob username={profile.username} size="xl" mood={mood} label="Your blob" panel="me" own />
          <div className="min-w-0">
            <h1 id="title-me" tabIndex={-1} className="type-display-title text-text-hi [overflow-wrap:anywhere] [text-wrap:balance]">
              {nameOf(profile)}
            </h1>
            <p className="type-label text-text-mid">@{profile.username}</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Settings" icon={<GearIcon />} className="absolute right-0 top-0" onClick={() => openSheet('profile')} />
        </header>

        <MeLayout
          aside={
            <>
              <section className="flex flex-col gap-3" aria-label="Setup">
                <h2 className="type-display-s text-text-hi">SETUP</h2>
                {/* One grouped list reads as "your things to set up", not as more stats (spec 13 §6.3) */}
                <div className="card max-w-xl overflow-hidden rounded-l bg-surface-1">
                  {setup.map((row, i) => (
                    <button
                      key={row.key}
                      type="button"
                      aria-label={`${row.title}: ${row.meta}`}
                      onClick={row.onOpen}
                      style={{ '--press-scale': 1 } as CSSProperties}
                      className={`pressable flex min-h-14 w-full items-center justify-between gap-3 px-(--card-pad) py-3 text-left hover:bg-surface-2 active:bg-surface-2 ${i > 0 ? 'border-t border-line' : ''}`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="type-title-s text-text-hi">{row.title}</span>
                        <span className="type-body-s text-text-low">{row.meta}</span>
                      </span>
                      <span aria-hidden="true" className="type-title-s shrink-0 text-text-low">
                        ›
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <div>
                <Button variant="secondary" size="m" className="w-full medium:w-auto" icon={<GearIcon />} onClick={() => openSheet('profile')}>
                  SETTINGS ›
                </Button>
              </div>
            </>
          }
        >
          <StatsDashboard />

          <ExerciseList userId={userId} />
        </MeLayout>
      </div>
    </div>
  )
}

/**
 * Wrappers for the wide Me layout (spec 15 §5.3, M4). `display: contents` until expanded, so phones keep the same order;
 * the grid and the sticky aside live in index.css. Own component so useStickyFit finds its element.
 */
function MeLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  const asideRef = useRef<HTMLDivElement>(null)
  useStickyFit(asideRef)
  return (
    <div className="me-layout contents">
      <div className="me-main contents">{children}</div>
      <div ref={asideRef} className="me-aside contents">
        {aside}
      </div>
    </div>
  )
}

/** "Optional · Push / Pull / Legs" or "Optional · 4 routines" (spec 07 §4.3). */
function routinesMeta(count: number, splitNames: string[], nextName: string | null): string {
  if (count === 0) return 'Optional · saved exercise lists'
  if (splitNames.length > 0) return `Optional · ${splitNames.slice(0, 3).join(' / ')}${splitNames.length > 3 ? '…' : ''}${nextName ? ` · next: ${nextName}` : ''}`
  return `Optional · ${count} ${count === 1 ? 'routine' : 'routines'}`
}
