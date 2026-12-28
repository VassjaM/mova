/** Which list a browser shows: the home view or one list inside it. Held in component state, never in the URL (spec 13 §6.1.8). */
export type BrowseView = { kind: 'home' } | { kind: 'group'; key: string } | { kind: 'favourites' } | { kind: 'all' } | { kind: 'yours' }

export const HOME_VIEW: BrowseView = { kind: 'home' }
export const viewKeyOf = (view: BrowseView): string => (view.kind === 'group' ? `group:${view.key}` : view.kind)

/**
 * Reads a view back from its key (the Exercises sheet gets it in the query string when it is re-opened from a detail).
 * The old key `archived` (spec 13) opens YOURS, where archived exercises live now (spec 18 §6.2.1).
 */
export function viewFromKey(key: string | null): BrowseView {
  if (key?.startsWith('group:')) return { kind: 'group', key: key.slice(6) }
  if (key === 'archived') return { kind: 'yours' }
  return key === 'favourites' || key === 'all' || key === 'yours' ? { kind: key } : HOME_VIEW
}
