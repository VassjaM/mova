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
export const writePickerMemory = (key: string, memory: PickerMemory): void => void memories.set(key, memory)
export const forgetPickerMemory = (key: string): void => void memories.delete(key)
export const clearPickerMemory = (): void => memories.clear()
