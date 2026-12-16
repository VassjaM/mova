import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { ProgressRing } from '../../components/ProgressRing'
import { WORKOUTS } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/** Placeholder content of the Today panel (spec 02 §7.1). */
export function TodayPanel() {
  const { openSheet } = useShell()

  return (
    <div className="px-safe pt-safe flex flex-col gap-[var(--stack-gap)]">
      <header>
        <p className="type-label text-text-mid">WEEK 51</p>
        <h1 id="title-today" tabIndex={-1} className="type-display-l text-text-hi">
          TODAY
        </h1>
      </header>

      <Card>
        <div className="flex items-center gap-5">
          <ProgressRing value={2 / 3} size="m" valueText="2 of 3 workouts this week">
            <span className="type-display-m tabular">2/3</span>
          </ProgressRing>
          <p className="type-label text-text-mid">WORKOUTS THIS WEEK</p>
        </div>
      </Card>

      {/* The only chalk-filled button in this view */}
      <Button variant="primary" size="l" className="w-full" onClick={() => openSheet('demo', 'start')}>
        START WORKOUT
      </Button>

      <h2 className="type-display-s mt-[var(--section-gap)] text-text-hi">RECENT</h2>
      {WORKOUTS.map((workout) => (
        <Card key={workout.id} pressable onClick={() => openSheet('demo', workout.id)}>
          <span className="type-title-s block text-text-hi">{workout.title}</span>
          <span className="type-body-s block text-text-low">{workout.meta}</span>
        </Card>
      ))}
      <Filler count={3} />
    </div>
  )
}
