/**
 * One registry for every mounted living blob (spec 16 section 8): one shared IntersectionObserver,
 * one visibilitychange listener and the `maxRunning` cap. A blob runs only while all gates are open;
 * the registry tells it so, the blob just toggles a CSS class (no remount, so the seeded idle phase survives).
 */
import { sequence } from '../../lib/motion'
import { canRun, pickRunning, type SlotCandidate } from './running'

interface Entry {
  id: number
  el: Element
  own: boolean
  allowed: boolean
  onScreen: boolean
  running: boolean
  notify: (running: boolean) => void
}

export interface BlobRegistration {
  /** Motion allowed by the caller: switch on, no reduced motion, its panel is the committed tab, no sheet over it. */
  setAllowed: (allowed: boolean) => void
  unregister: () => void
}

const entries = new Map<number, Entry>()
const byElement = new WeakMap<Element, Entry>()
const listeners = new Set<() => void>()
let nextId = 0
let observer: IntersectionObserver | null = null
let maxRunning: number = sequence.blob.maxRunning
let pageVisible = typeof document === 'undefined' ? true : document.visibilityState === 'visible'
let queued = false
let runningNow = 0

function onIntersect(batch: IntersectionObserverEntry[]) {
  for (const item of batch) {
    const entry = byElement.get(item.target)
    if (entry) entry.onScreen = item.isIntersecting
  }
  schedule()
}

function onVisibility() {
  pageVisible = document.visibilityState === 'visible'
  schedule()
}

// Many blobs mount in one commit: recompute once, in a microtask
function schedule() {
  if (queued) return
  queued = true
  queueMicrotask(() => {
    queued = false
    recompute()
  })
}

function recompute() {
  const candidates: SlotCandidate[] = []
  for (const e of entries.values()) {
    if (canRun({ allowed: e.allowed, onScreen: e.onScreen, pageVisible })) {
      candidates.push({ id: e.id, own: e.own, top: e.el.getBoundingClientRect().top })
    }
  }
  const slots = pickRunning(candidates, maxRunning)
  let count = 0
  for (const e of entries.values()) {
    const next = slots.has(e.id)
    if (next) count += 1
    if (next !== e.running) {
      e.running = next
      e.notify(next)
    }
  }
  if (count !== runningNow) {
    runningNow = count
    listeners.forEach((listener) => listener())
  }
}

/** Starts watching a blob wrapper. `notify` is called whenever its running state changes (false at first). */
export function registerBlob(el: Element, opts: { own: boolean; notify: (running: boolean) => void }): BlobRegistration {
  const entry: Entry = { id: nextId++, el, own: opts.own, allowed: false, onScreen: typeof IntersectionObserver === 'undefined', running: false, notify: opts.notify }
  if (entries.size === 0) document.addEventListener('visibilitychange', onVisibility)
  entries.set(entry.id, entry)
  byElement.set(el, entry)
  if (typeof IntersectionObserver !== 'undefined') {
    observer ??= new IntersectionObserver(onIntersect, { threshold: 0 })
    observer.observe(el)
  }
  // The page may have been hidden while no blob was registered
  pageVisible = document.visibilityState === 'visible'
  schedule()
  return {
    setAllowed(allowed) {
      if (entry.allowed === allowed) return
      entry.allowed = allowed
      schedule()
    },
    unregister() {
      observer?.unobserve(el)
      byElement.delete(el)
      entries.delete(entry.id)
      if (entries.size === 0) document.removeEventListener('visibilitychange', onVisibility)
      schedule()
    },
  }
}

/** How many blobs run right now (the /dev/ui counter). */
export const runningCount = (): number => runningNow

/** Subscribe to changes of `runningCount`. */
export function subscribeRunning(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** /dev/ui only: try another cap on the iPhone. The shipped value is `sequence.blob.maxRunning`. */
export function setMaxRunning(max: number): void {
  maxRunning = max
  schedule()
}

export const getMaxRunning = (): number => maxRunning
