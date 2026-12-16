export type TabId = 'today' | 'crew' | 'me'

export const TABS: readonly { id: TabId; path: `/${TabId}`; label: string; docTitle: string }[] = [
  { id: 'today', path: '/today', label: 'Today', docTitle: 'Today · MOVA' },
  { id: 'crew', path: '/crew', label: 'Crew', docTitle: 'Crew · MOVA' },
  { id: 'me', path: '/me', label: 'Me', docTitle: 'Me · MOVA' },
]

export function tabIndex(tab: TabId): 0 | 1 | 2 {
  return TABS.findIndex((t) => t.id === tab) as 0 | 1 | 2
}

export function isTabId(value: string | undefined): value is TabId {
  return TABS.some((t) => t.id === value)
}
