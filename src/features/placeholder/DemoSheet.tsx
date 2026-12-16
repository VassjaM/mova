import { useId } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { Button } from '../../components/Button'

const ROW_COUNT = 30

/** Phase-2 test sheet: long enough to try scroll-vs-drag, with an input and a second close button. */
export function DemoSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { closeSheet } = useShell()
  const noteId = useId()

  return (
    <div className="flex flex-col gap-4">
      <p className="type-body-m text-text-mid">
        This is a placeholder sheet. Swipe down, tap ✕, press Esc or go back to close it.
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor={noteId} className="type-label text-text-mid">
          Note
        </label>
        {/* 17px text (type-body-l) keeps iOS from zooming into the field */}
        <input
          id={noteId}
          type="text"
          className="type-body-l h-12 rounded-m bg-surface-2 px-4 text-text-hi placeholder:text-text-low"
        />
      </div>
      <ul className="flex flex-col">
        {Array.from({ length: ROW_COUNT }, (_, i) => (
          <li key={i} className="type-body-m border-b border-line py-3 text-text-hi">
            Row {i + 1}
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="m" onClick={() => closeSheet()}>
        CLOSE
      </Button>
    </div>
  )
}
