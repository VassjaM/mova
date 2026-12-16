/**
 * Tiny external store for the pager position (spec 02 §4.8). The pager is the only writer;
 * the bottom bar reads it and writes the DOM directly, so no React state changes per frame.
 */
type Listener = (p: number) => void

let progress = 0
const listeners = new Set<Listener>()

/** Fractional panel index: 0 = Today, 2 = Me. */
export function getProgress(): number {
  return progress
}

export function setProgress(p: number): void {
  progress = p
  listeners.forEach((listener) => listener(p))
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
