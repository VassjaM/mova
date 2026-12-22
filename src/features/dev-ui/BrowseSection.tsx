import { useState } from 'react'
import type { Tile } from '../exercises/browse'
import { GroupGrid } from '../exercises/browse/GroupGrid'
import { GroupHeader } from '../exercises/browse/GroupHeader'
import { StarButton } from '../exercises/browse/StarButton'
import { useBrowseView } from '../exercises/browse/useBrowseView'
import { Caption, Note, Section } from './Section'

const TILES: Tile[] = [
  { key: 'chest', label: 'Chest', count: 8, trained: 5, picked: 2, wide: false, spanFull: false },
  { key: 'back', label: 'Back', count: 8, trained: 0, picked: 0, wide: false, spanFull: false },
  { key: 'shoulders', label: 'Shoulders', count: 5, trained: 2, picked: 0, wide: false, spanFull: false },
  { key: 'full-body', label: 'Full body', count: 2, trained: 0, picked: 0, wide: false, spanFull: true },
  { key: 'cardio', label: 'Cardio', count: 10, trained: 1, picked: 0, wide: true, spanFull: false },
]

/** V1 demo: the real view hook in a scroll box (class sheet-body, so the scroll reset is visible). Use the toolbar's 0.25x. */
function ViewChangeDemo() {
  const browse = useBrowseView()
  const open = browse.view.kind === 'group' ? browse.view.key : null
  return (
    <div className="sheet-body h-72 overflow-y-auto rounded-l bg-surface-1 p-4">
      <div ref={browse.viewportRef}>
        {open ? (
          <div className="flex flex-col gap-2">
            <GroupHeader title={open} count={20} onBack={browse.back} />
            <ul>
              {Array.from({ length: 20 }, (_, i) => (
                <li key={i} className="type-title-s flex min-h-14 items-center text-text-hi">
                  {open} exercise {i + 1}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <GroupGrid
            tiles={[...TILES, ...TILES.slice(0, 3).map((t) => ({ ...t, key: t.key + '-2', label: t.label + ' 2' }))]}
            mode="picker"
            onOpen={(tile) => browse.open({ kind: 'group', key: tile.label }, tile.key)}
          />
        )}
      </div>
    </div>
  )
}

/** Exercise browser parts (spec 13): star toggle (V9), group boxes with the picked badge (V2), view header. */
export function BrowseSection() {
  const [on, setOn] = useState(false)
  const [chip, setChip] = useState(true)
  const [picked, setPicked] = useState(2)
  return (
    <Section id="browse" title="Browse">
      <Note>Tap the star: it grows in from 0.85 (never 0), turns off instantly. With Reduce Motion it swaps at once. Chalk, never gold.</Note>
      <div className="flex items-center gap-4 rounded-l bg-surface-1 p-4">
        <StarButton on={on} name="Bench press" onToggle={setOn} />
        <StarButton variant="chip" on={chip} name="Bench press" onToggle={setChip} />
      </div>
      <Caption>GROUP BOXES (PICKER)</Caption>
      <Note>Tap CHEST to change the pick badge (0 to 3): it fades and scales in, the digit rolls.</Note>
      <div className="rounded-l bg-surface-1 p-4">
        <GroupGrid
          tiles={TILES.map((t) => (t.key === 'chest' ? { ...t, picked } : t))}
          mode="picker"
          cardioPreview="Running · Walking · Hiking · +7"
          onOpen={(tile) => tile.key === 'chest' && setPicked((p) => (p + 1) % 4)}
        />
      </div>
      <Caption>GROUP BOXES (EXERCISES SHEET)</Caption>
      <div className="rounded-l bg-surface-1 p-4">
        <GroupGrid tiles={TILES} mode="browse" onOpen={() => {}} />
      </div>
      <Caption>VIEW CHANGE (V1)</Caption>
      <Note>Open a box, then go back: the old view is gone at once, the new one fades and shifts in (from the right going in, from the left coming back). Going in resets the scroll, coming back restores it and focuses the box. Tap twice quickly to check the retarget. Reduce Motion: fade only.</Note>
      <ViewChangeDemo />
      <Caption>VIEW HEADER</Caption>
      <div className="rounded-l bg-surface-1 p-4">
        <GroupHeader title="Chest" count={8} onBack={() => {}} />
      </div>
    </Section>
  )
}
