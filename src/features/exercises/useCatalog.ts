import { useCallback, useEffect, useState } from 'react'
import {
  fetchCatalog,
  fetchLastSets,
  readCatalogCache,
  readLastSetsCache,
  subscribeCatalog,
  type CatalogCache,
  type LastSetsCache,
} from './catalog'
import { withAppended } from './yours'

export type CatalogStatus = 'loading' | 'ready' | 'offline'

/**
 * Catalog + last values for the pickers (spec 06 §4.3). Renders from the cache at once and
 * refreshes in the background; without a cache and without a connection the status is `offline`.
 */
export function useCatalog(userId: string) {
  const [catalog, setCatalog] = useState<CatalogCache | null>(() => readCatalogCache(userId))
  const [lastSets, setLastSets] = useState<LastSetsCache | null>(() => readLastSetsCache(userId))
  const [failed, setFailed] = useState(false)
  const [retrying, setRetrying] = useState(false)

  const refresh = useCallback(async () => {
    const [nextCatalog, nextLast] = await Promise.all([fetchCatalog(userId), fetchLastSets(userId)])
    if (nextCatalog) setCatalog(nextCatalog)
    if (nextLast) setLastSets(nextLast)
    setFailed(!nextCatalog)
    setRetrying(false)
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // A create / rename / archive / delete in a sheet shows on screens that stay open behind it (Me)
  useEffect(
    () =>
      subscribeCatalog(() => {
        const next = readCatalogCache(userId)
        if (next) setCatalog(next)
      }),
    [userId],
  )

  const status: CatalogStatus = catalog ? 'ready' : failed && !retrying ? 'offline' : 'loading'

  return {
    status,
    rows: catalog?.rows ?? [],
    groups: catalog?.groups ?? [],
    lastSets: lastSets?.byExercise ?? {},
    /** Reads the catalog again after a custom exercise was created or after TRY AGAIN. */
    reload: () => {
      setRetrying(true)
      void refresh()
    },
    /** Adds a freshly created exercise without waiting for the network. */
    addLocal: (exercise: NonNullable<typeof catalog>['rows'][number]) =>
      setCatalog((c) => (c ? { ...c, rows: withAppended(c.rows, exercise) } : c)),
  }
}
