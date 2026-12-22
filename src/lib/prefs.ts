/**
 * Device settings (spec 06 §4.8): never synced, not per user, never cleared on logout.
 * A tiny store with subscribe, so screens react live when a switch is toggled.
 */
import { useSyncExternalStore } from 'react'
import { readJson, writeJson } from './storage'

export interface Prefs {
  /** Tap instead of hold to log a set. */
  tapToLog: boolean
  /** Rest timer, workout clock and duration. */
  showTimes: boolean
  /** Blobs breathe, blink, react and play. Off: faces stay, nothing moves (spec 16 section 9.2). Default on. */
  livingBlobs: boolean
}

const KEY = 'mova.prefs'
const listeners = new Set<() => void>()

function load(): Prefs {
  const stored = readJson<Partial<Prefs>>(KEY)
  // A missing key reads as on
  return { tapToLog: stored?.tapToLog === true, showTimes: stored?.showTimes === true, livingBlobs: stored?.livingBlobs !== false }
}

let current = load()

export const getPrefs = (): Prefs => current

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  current = { ...current, [key]: value }
  writeJson(KEY, current)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return
    current = load()
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, getPrefs)
}
