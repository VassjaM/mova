/**
 * Picks that survive an accidental close of the picker (spec 13 Q5, §6.1.8). Memory only, no
 * localStorage: a reload, a logout, START or ADD start empty again.
 */
import type { BrowseView } from './browse/useBrowseView'

export interface PickerMemory {
  selected: string[]
  planned: Record<string, number> | null
  repeatOf: string | null
  routine: { id: string; name: string } | null
  view: BrowseView
  query: string
}

const memories = new Map<string, PickerMemory>()

export const readPickerMemory = (key: string | undefined): PickerMemory | null => (key ? (memories.get(key) ?? null) : null)
export function writePickerMemory(key: string, memory: PickerMemory): void {
  // Only the add picker of the current workout matters; older `add:<draft>` keys would never be read again
  if (key.startsWith('add:')) for (const other of [...memories.keys()]) if (other.startsWith('add:') && other !== key) memories.delete(other)
  memories.set(key, memory)
}
export const forgetPickerMemory = (key: string): void => void memories.delete(key)
export const clearPickerMemory = (): void => memories.clear()

/** A deleted exercise must not come back as a pick (spec 18 §12). */
export function forgetExerciseInMemories(id: string): void {
  for (const [key, memory] of memories) {
    const { [id]: _gone, ...planned } = memory.planned ?? {}
    memories.set(key, { ...memory, selected: memory.selected.filter((x) => x !== id), planned: memory.planned ? planned : null })
  }
}
