import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import { useCacheValue } from '../../lib/cacheStore'
import { FAVOURITES_HOME_LIMIT, favouriteRows, groupRows, groupTiles, rowsOfGroup, OTHER_KEY } from '../exercises/browse'
import { GroupGrid } from '../exercises/browse/GroupGrid'
import { GroupHeader } from '../exercises/browse/GroupHeader'
import { SearchIcon } from '../exercises/browse/SearchIcon'
import { StarButton } from '../exercises/browse/StarButton'
import { viewFromKey, viewKeyOf, useBrowseView } from '../exercises/browse/useBrowseView'
import { fetchArchivedExercises } from '../exercises/catalog'
import { refreshFavouritesOnce, toggleFavourite, useFavourites } from '../exercises/favourites'
import type { CatalogExercise } from '../exercises/types'
import { useCatalog } from '../exercises/useCatalog'
import { useSignedIn } from '../auth/useAuth'
import { relativeDate } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { exerciseMeta } from './exerciseMeta'
import { loadRecords, recordsStore } from './useRecords'

// NFD makes the search accent-insensitive (same rule as the picker)
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Exercises sheet (spec 13 §6.2.2): browse every exercise by muscle group, with favourites and archived ones. */
export function ExercisesSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const { openSheet } = useShell()
  const today = useToday()
  const catalog = useCatalog(userId)
  const bests = useCacheValue(recordsStore, userId)?.byExercise ?? null
  const favourites = useFavourites(userId)
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState<CatalogExercise[]>([])

  // Coming back from an exercise detail (‹ EXERCISES) reopens the view that was left
  const search = useLocation().search
  const [initial] = useState(() => viewFromKey(new URLSearchParams(search).get('view')))
  const q = normalize(query.trim())
  const searching = q !== ''
  const browse = useBrowseView(initial, searching)
  const { view } = browse

  useEffect(() => {
    void loadRecords(userId)
    refreshFavouritesOnce(userId)
    let alive = true
    void fetchArchivedExercises().then((rows) => {
      if (alive && rows) setArchived(rows)
    })
    return () => {
      alive = false
    }
  }, [userId])

  const { rows, groups } = catalog
  const favs = useMemo(() => favouriteRows(rows, favourites), [rows, favourites])
  const tiles = useMemo(() => groupTiles(rows, groups, { bests }), [rows, groups, bests])
  const results = useMemo(() => {
    if (!searching) return []
    return [...rows, ...archived]
      .filter((e) => normalize(e.name).includes(q) || normalize(groups.find((g) => g.key === e.muscleGroup)?.label ?? 'Other').includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [rows, archived, groups, searching, q])

  // Results grouped by muscle group like the picker's (spec 13 §6.2.2: search "as the picker")
  const resultSections = useMemo(() => {
    const keys = [...groups.map((g) => g.key), null]
    return keys
      .map((key) => ({ key: key ?? 'other', label: key ? (groups.find((g) => g.key === key)?.label ?? key) : 'Other', items: results.filter((e) => (key ? e.muscleGroup === key : !groups.some((g) => g.key === e.muscleGroup))) }))
      .filter((section) => section.items.length > 0)
  }, [groups, results])

  // The detail sheet gets the current view in its back target
  const openDetail = (e: CatalogExercise) => openSheet('exercise', e.id, { from: { sheet: 'exercises', search: `?view=${encodeURIComponent(viewKeyOf(view))}` } })

  const row = (e: CatalogExercise, isArchived = false) => {
    const stats = bests?.[e.id]
    const favourite = favourites.has(e.id)
    return (
      <li key={e.id} className="flex items-center">
        <button
          type="button"
          onClick={() => openDetail(e)}
          className="pressable row-hover flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 rounded-m px-1 text-left"
        >
          <span className="flex min-w-0 flex-col">
            <span className="type-title-s flex items-center gap-2 text-text-hi">
              <span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span>
              {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
            </span>
            <span className="type-body-s text-text-low">{exerciseMeta(e, stats)}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {stats?.lastDate ? <span className="type-body-s text-text-low">{relativeDate(stats.lastDate, today)}</span> : null}
            <span aria-hidden="true" className="type-title-s text-text-low">
              ›
            </span>
          </span>
        </button>
        {isArchived ? null : <StarButton on={favourite} name={e.name} onToggle={(next) => toggleFavourite(userId, e.id, next)} />}
      </li>
    )
  }

  if (catalog.status === 'loading') {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-14 rounded-m bg-surface-2" />
        ))}
      </div>
    )
  }
  if (catalog.status === 'offline') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="type-body-m text-text-mid">Can't load exercises. Check your connection.</p>
        <Button variant="secondary" size="m" onClick={catalog.reload}>
          TRY AGAIN
        </Button>
      </div>
    )
  }

  // What the active view lists
  const list = (() => {
    if (view.kind === 'group') {
      const inGroup = rowsOfGroup(rows, groups, view.key)
      const { done, notDone } = groupRows(inGroup, bests, 'me')
      const title = view.key === OTHER_KEY ? 'Other' : (groups.find((g) => g.key === view.key)?.label ?? view.key)
      return { title, count: inGroup.length, done, notDone, archived: false }
    }
    if (view.kind === 'favourites') return { title: 'FAVOURITES', count: favs.length, done: favs, notDone: [], archived: false }
    if (view.kind === 'archived') return { title: 'ARCHIVED', count: archived.length, done: archived, notDone: [], archived: true }
    return null
  })()

  return (
    <div className="flex flex-col gap-4 pb-2">
      <TextField
        label="Search"
        type="search"
        enterKeyHint="search"
        autoCorrect="off"
        autoCapitalize="off"
        placeholder="Search exercises"
        value={query}
        onChange={(e) => {
          if (query.trim() === '' && e.target.value.trim() !== '') browse.stashScroll()
          setQuery(e.target.value)
        }}
        leading={<SearchIcon />}
      />
      <span className="sr-only" role="status" aria-live="polite">
        {searching ? `${results.length} exercises` : ''}
      </span>

      <div ref={browse.viewportRef} className="flex flex-col gap-4">
        {searching ? (
          <>
            {resultSections.map((section) => (
              <section key={section.key} aria-label={section.label}>
                <h2 className="type-label mb-1 text-text-mid">{section.label.toUpperCase()}</h2>
                <ul>{section.items.map((e) => row(e, archived.some((a) => a.id === e.id)))}</ul>
              </section>
            ))}
            {results.length === 0 ? <p className="type-body-m text-text-mid">{`No exercise called "${query.trim()}".`}</p> : null}
          </>
        ) : list ? (
          <>
            <GroupHeader title={list.title} count={list.count} onBack={browse.back} />
            {list.count === 0 ? <p className="type-body-m text-text-mid">No exercises here.</p> : null}
            <ul>{list.done.map((e) => row(e, list.archived))}</ul>
            {list.notDone.length > 0 ? (
              <section aria-label="Not done yet">
                {list.done.length > 0 ? <h3 className="type-label mb-1 text-text-low">NOT DONE YET</h3> : null}
                <ul>{list.notDone.map((e) => row(e))}</ul>
              </section>
            ) : null}
          </>
        ) : (
          <>
            {favs.length > 0 ? (
              <section aria-label="Favourites">
                <h2 className="type-label mb-1 text-text-mid">FAVOURITES</h2>
                <ul>{favs.slice(0, FAVOURITES_HOME_LIMIT).map((e) => row(e))}</ul>
                {favs.length > FAVOURITES_HOME_LIMIT ? (
                  <Button variant="ghost" size="m" data-browse-id="favourites" onClick={() => browse.open({ kind: 'favourites' }, 'favourites')}>
                    ALL FAVOURITES · {favs.length}
                  </Button>
                ) : null}
              </section>
            ) : (
              <p className="type-body-s text-text-low">Tap ☆ to keep an exercise at the top of the list.</p>
            )}

            <GroupGrid tiles={tiles} mode="browse" onOpen={(tile) => browse.open({ kind: 'group', key: tile.key }, tile.key)} />

            {archived.length > 0 ? (
              <div className="flex justify-center">
                <Button variant="ghost" size="m" data-browse-id="archived" onClick={() => browse.open({ kind: 'archived' }, 'archived')}>
                  ARCHIVED · {archived.length}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
