import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { ProgressRing } from '../../components/ProgressRing'
import { WORKOUTS } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/**
 * Placeholder content of the Today panel (spec 02 §7.1, spec 03 §6.3). One stack on phones;
 * on wide screens the summary becomes a sticky aside next to the recent list.
 */
export function TodayPanel() {
  const { openSheet } = useShell()

  return (
    <div className="px-safe pt-safe">
      <div className="panel-frame flex flex-col gap-[var(--stack-gap)]">
        <header>
          <p className="type-label text-text-mid">WEEK 51</p>
          <h1 id="title-today" tabIndex={-1} className="type-display-title text-text-hi">
            TODAY
          </h1>
        </header>

        <div className="flex flex-col gap-[var(--stack-gap)] medium:grid medium:grid-cols-[var(--aside-w)_minmax(0,1fr)] medium:items-start medium:gap-[var(--section-gap)]">
          {/* Sticks to the document while the recent list scrolls (no transformed ancestor in static mode) */}
          <div className="flex flex-col gap-[var(--stack-gap)] medium:sticky medium:top-[var(--page-top)]">
            <Card>
              <div className="flex items-center gap-5">
                <ProgressRing value={2 / 3} size="m" valueText="2 of 3 workouts this week">
                  <span className="type-display-m tabular">2/3</span>
                </ProgressRing>
                <p className="type-label text-text-mid">WORKOUTS THIS WEEK</p>
              </div>
            </Card>

            {/* The only chalk-filled button in this view; never wider than the aside */}
            <Button variant="primary" size="l" className="w-full" onClick={() => openSheet('demo', 'start')}>
              START WORKOUT
            </Button>
          </div>

          <div className="flex flex-col gap-[var(--stack-gap)]">
            <h2 className="type-display-s mt-[var(--section-gap)] text-text-hi medium:mt-0">RECENT</h2>
            <div className="card-grid">
              {WORKOUTS.map((workout) => (
                <Card key={workout.id} pressable onClick={() => openSheet('demo', workout.id)}>
                  <span className="type-title-s block text-text-hi">{workout.title}</span>
                  <span className="type-body-s block text-text-low">{workout.meta}</span>
                </Card>
              ))}
            </div>
            <Filler count={3} />
          </div>
        </div>
      </div>
    </div>
  )
}
