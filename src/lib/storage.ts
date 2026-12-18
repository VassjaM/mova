/** localStorage as JSON. Storage can be blocked or full: reads return null and writes are best effort. */

export function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Caches are optional; a full or blocked storage must never break the app
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing to remove
  }
}

/** A value cached per user: reads ignore entries of another user (spec 06 §10.5). */
export function readUserCache<T extends { userId: string }>(key: string, userId: string): T | null {
  const value = readJson<T>(key)
  return value && value.userId === userId ? value : null
}
