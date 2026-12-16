import { useShell } from '../../app/ShellContext'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { ME_ROWS, MUSCLE_CHIPS } from '../placeholder/data'
import { Filler } from '../placeholder/Filler'

/** Placeholder content of the Me panel (spec 02 §7.3). */
export function MePanel() {
  const { openSheet } = useShell()

  return (
    <div className="px-safe pt-safe flex flex-col gap-[var(--stack-gap)]">
      <header className="flex flex-col items-start gap-3">
        <Avatar username="you" size="xl" />
        <div>
          <h1 id="title-me" tabIndex={-1} className="type-display-l text-text-hi">
            YOU
          </h1>
          <p className="type-label text-text-mid">@you</p>
        </div>
      </header>

      {/* Nested horizontal scroller: opts out of the pager, so swiping it scrolls the chips */}
      <div data-pager-ignore className="-mx-[var(--page-x)] flex touch-pan-x gap-2 overflow-x-auto px-[var(--page-x)] py-1">
        {MUSCLE_CHIPS.map((chip) => (
          <Button key={chip} variant="secondary" size="s">
            {chip}
          </Button>
        ))}
      </div>

      {ME_ROWS.map((row) => (
        <Card key={row.param} pressable onClick={() => openSheet('demo', row.param)}>
          <span className="type-title-s block text-text-hi">{row.title}</span>
        </Card>
      ))}
      <Filler count={10} />
    </div>
  )
}
