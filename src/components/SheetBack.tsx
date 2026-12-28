import { useLocation } from 'react-router'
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

/** Where this sheet was opened from inside another sheet (spec 07 §3.1), if anywhere. */
export function useSheetOrigin(): SheetOrigin | null {
  const state = useLocation().state as { from?: SheetOrigin } | null
  return state?.from ?? null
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
