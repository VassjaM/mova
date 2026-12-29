import { useShell, type SheetOrigin } from '../app/ShellContext'
import { Button } from './Button'
import { openOrigin } from './sheetOrigin'

const LABELS: Record<string, string> = {
  workout: 'WORKOUT',
  exercise: 'EXERCISE',
  profile: 'SETTINGS',
  exercises: 'EXERCISES',
  routines: 'ROUTINES',
  calendar: 'CALENDAR',
}

/** "‹ WORKOUT": swaps back to the sheet this one was opened from (system back would skip to the tab). */
export function SheetBack({ origin, label }: { origin: SheetOrigin | null; label?: string }) {
  const { openSheet } = useShell()
  if (!origin) return null
  return (
    <div className="-mt-2">
      <Button variant="ghost" size="s" onClick={() => openOrigin(openSheet, origin)}>
        ‹ {label ?? LABELS[origin.sheet] ?? 'BACK'}
      </Button>
    </div>
  )
}
