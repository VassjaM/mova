import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { TextField } from '../../components/TextField'
import { useCacheValue } from '../../lib/cacheStore'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { FAVOURITES_HOME_LIMIT, favouriteRows, groupRows, groupTiles, rowsOfGroup, OTHER_KEY } from '../exercises/browse'
import { GroupGrid } from '../exercises/browse/GroupGrid'
import { GroupHeader } from '../exercises/browse/GroupHeader'
import { SearchIcon } from '../exercises/browse/SearchIcon'
import { StarButton } from '../exercises/browse/StarButton'
import { viewFromKey, viewKeyOf, useBrowseView } from '../exercises/browse/useBrowseView'
import { archivedStore, fetchArchivedExercises } from '../exercises/catalog'
import { ownRows, yoursLine } from '../exercises/yours'
import { yoursMeta } from '../exercises/yoursMeta'
import { refreshFavouritesOnce, toggleFavourite, useFavourites } from '../exercises/favourites'
import type { CatalogExercise } from '../exercises/types'
import { useCatalog } from '../exercises/useCatalog'
import { useSignedIn } from '../auth/useAuth'
import { relativeDate } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { exerciseMeta } from './exerciseMeta'
import { loadRecords, recordsStore } from './useRecords'

const NONE: CatalogExercise[] = []

/** Scrolls the sheet body only, so the window and fixed ancestors never jump (iOS Safari). */
function scrollIntoSheet(el: HTMLElement): void {
  const body = el.closest<HTMLElement>('.sheet-body')
  if (!body) return
  const box = el.getBoundingClientRect()
  const area = body.getBoundingClientRect()
  if (box.top < area.top) body.scrollTop -= area.top - box.top
  else if (box.bottom > area.bottom) body.scrollTop += box.bottom - area.bottom
}

// NFD makes the search accent-insensitive (same rule as the picker)
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Exercises sheet (spec 13 §6.2.2): browse every exercise by muscle group, with favourites and YOURS (own + archived). */
export function ExercisesSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const { openSheet } = useShell()
  const today = useToday()
  const catalog = useCatalog(userId)
  const bests = useCacheValue(recordsStore, userId)?.byExercise ?? null
  const favourites = useFavourites(userId)
  const [query, setQuery] = useState('')
  // Cached by Me and by every change, so the YOURS box says "n archived" from the first frame (spec 18 §11)
  const archived = useCacheValue(archivedStore, userId)?.rows ?? NONE
  const reduced = useReducedMotion()
  const arrivedRef = useRef<HTMLLIElement>(null)

  // Coming back from an exercise detail (‹ EXERCISES) reopens the view that was left
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const [initial] = useState(() => viewFromKey(new URLSearchParams(search).get('view')))
  // A6: the exercise that was just created arrives highlighted (spec 18 S2); `created` rides in the query after CREATE
  const [arrived, setArrived] = useState<string | null>(() => new URLSearchParams(search).get('created'))
  const q = normalize(query.trim())
  const searching = q !== ''
  const browse = useBrowseView(initial, searching)
  const { view } = browse

  // A6: opacity + y, then the highlight behind the row fades over `slow`; reduced motion: no move, the fades stay
  useGSAP(
    () => {
      const li = arrivedRef.current
      if (!arrived || !li) return
      scrollIntoSheet(li)
      gsap.fromTo(
        li,
        { opacity: 0, y: reduced ? 0 : sequence.browse.arriveY },
        { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy, clearProps: 'opacity,transform' },
      )
      gsap.fromTo(
        li.querySelector('[data-arrive-bg]'),
        { opacity: 1 },
        { opacity: 0, duration: duration.slow, ease: ease.color, onComplete: () => setArrived(null) },
      )
    },
    { dependencies: [arrived, catalog.status, view.kind, reduced], revertOnUpdate: false },
  )

  // `created` and `focus` are one-shot: drop them so a reload does not highlight or focus again (history state stays)
  useEffect(() => {
    const params = new URLSearchParams(search)
    if (!params.has('created') && !params.has('focus')) return
    navigate(`${pathname}?view=${encodeURIComponent(viewKeyOf(initial))}`, { replace: true, state })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, for the query this sheet opened with
  }, [])

  useEffect(() => {
    void loadRecords(userId)
    refreshFavouritesOnce(userId)
    void fetchArchivedExercises(userId)
  }, [userId])

  // After DELETE the sheet swaps to YOURS and the heading takes focus (spec 18 §6.4.2); the view hook only focuses on a view change
  const [focusHeading] = useState(() => new URLSearchParams(search).get('focus') === 'heading')
  const focused = useRef(false)
  useLayoutEffect(() => {
    if (!focusHeading || focused.current || catalog.status !== 'ready') return
    const heading = browse.viewportRef.current?.querySelector<HTMLElement>('[data-browse-heading]')
    if (!heading) return
    focused.current = true
    heading.focus({ preventScroll: true })
  })

  const { rows, groups } = catalog
  const favs = useMemo(() => favouriteRows(rows, favourites), [rows, favourites])
  const tiles = useMemo(() => groupTiles(rows, groups, { bests }), [rows, groups, bests])
  const yours = useMemo(() => ownRows(rows), [rows])
  const archivedYours = useMemo(() => [...archived].sort((a, b) => a.name.localeCompare(b.name)), [archived])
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
  const origin = { sheet: 'exercises', search: `?view=${encodeURIComponent(viewKeyOf(view))}` } as const
  const openDetail = (e: CatalogExercise) => openSheet('exercise', e.id, { from: origin })
  const openNew = (search?: string) => openSheet('exercise-new', undefined, { search, from: origin })
  // S1: a search without a result offers to create it; a group view preselects its group (cardio: its type)
  const createFromSearch = () => {
    const params = new URLSearchParams({ name: query.trim().slice(0, 40) })
    if (view.kind === 'group') {
      if (view.key === 'cardio') params.set('kind', 'cardio')
      else if (view.key !== OTHER_KEY) params.set('group', view.key)
    }
    openNew(`?${params}`)
  }

  const row = (e: CatalogExercise, isArchived = false, inYours = false) => {
    const stats = bests?.[e.id]
    const isNew = inYours && e.id === arrived
    const favourite = favourites.has(e.id)
    return (
      <li key={e.id} ref={isNew ? arrivedRef : undefined} className={`flex items-center ${isNew ? 'relative isolate' : ''}`}>
        {isNew ? <span data-arrive-bg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-m bg-surface-2" /> : null}
        <button
          type="button"
          onClick={() => openDetail(e)}
          className="pressable row-hover flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 rounded-m px-1 text-left"
        >
          <span className="flex min-w-0 flex-col">
            <span className="type-title-s flex items-center gap-2 text-text-hi">
              <span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span>
              {e.userId && !inYours ? <span className="type-label-s text-text-mid">YOURS</span> : null}
            </span>
            <span className="type-body-s text-text-low">{inYours ? yoursMeta(e, groups, stats?.sessionCount ?? 0, isArchived) : exerciseMeta(e, stats)}</span>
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
      return { title, count: inGroup.length, done, notDone }
    }
    if (view.kind === 'favourites') return { title: 'FAVOURITES', count: favs.length, done: favs, notDone: [] }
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
            {results.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="type-body-m text-text-mid">{`No exercise called "${query.trim()}".`}</p>
                <Button variant="secondary" size="m" onClick={createFromSearch}>
                  {`CREATE "${query.trim().slice(0, 40)}"`}
                </Button>
              </div>
            ) : null}
          </>
        ) : view.kind === 'yours' ? (
          <>
            <GroupHeader title="YOURS" count={yours.length} onBack={browse.back} />
            <Button variant="secondary" size="m" className="w-full" onClick={() => openNew()}>
              + NEW EXERCISE
            </Button>
            {yours.length + archivedYours.length === 0 ? (
              <p className="type-body-m text-text-mid">Nothing here yet. Create an exercise for anything the list misses, like a machine at your gym.</p>
            ) : null}
            <ul>{yours.map((e) => row(e, false, true))}</ul>
            {archivedYours.length > 0 ? (
              <section aria-label="Archived">
                <h3 className="type-label mb-1 text-text-low">ARCHIVED · {archivedYours.length}</h3>
                <ul>{archivedYours.map((e) => row(e, true, true))}</ul>
              </section>
            ) : null}
          </>
        ) : list ? (
          <>
            <GroupHeader title={list.title} count={list.count} onBack={browse.back} />
            {list.count === 0 ? <p className="type-body-m text-text-mid">No exercises here.</p> : null}
            <ul>{list.done.map((e) => row(e))}</ul>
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

            <GroupGrid
              tiles={tiles}
              mode="browse"
              onOpen={(tile) => browse.open({ kind: 'group', key: tile.key }, tile.key)}
              yours={{ count: yours.length, line: yoursLine(yours.length, archived.length), archived: archived.length, onOpen: () => browse.open({ kind: 'yours' }, 'yours') }}
            />
          </>
        )}
      </div>
    </div>
  )
}
