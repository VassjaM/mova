import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { RollingNumber } from '../../components/RollingNumber'
import { TextField } from '../../components/TextField'
import { useCacheValue } from '../../lib/cacheStore'
import { catalogOrder } from '../cardio/catalogOrder'
import { recordsStore } from '../progress/useRecords'
import { cardioContext, formatLastTime } from '../workouts/suggest'
import { MAX_EXERCISES } from '../workouts/draft'
import { useToday } from '../workouts/useToday'
import {
  CARDIO_KEY,
  FAVOURITES_HOME_LIMIT,
  OTHER_KEY,
  favouriteRows,
  groupRows,
  groupTiles,
  mostUsed,
  pickSummary,
  recentFallback,
  rowsOfGroup,
} from './browse'
import { GroupGrid } from './browse/GroupGrid'
import { GroupHeader } from './browse/GroupHeader'
import { SearchIcon } from './browse/SearchIcon'
import { HOME_VIEW, useBrowseView } from './browse/useBrowseView'
import { LazyExerciseForm } from './exerciseFormLoader'
import { useFavourites } from './favourites'
import { archivedStore, fetchArchivedExercises } from './catalog'
import { forgetPickerMemory, readPickerMemory, writePickerMemory } from './pickerMemory'
import { StartFrom } from './StartFrom'
import type { CatalogExercise, LastSets, MuscleGroup } from './types'
import { useCatalog } from './useCatalog'

export interface PickResult {
  exercises: CatalogExercise[]
  /** Planned set counts, only when the selection came from REPEAT LAST unchanged. */
  planned: Record<string, number> | null
  repeatOf: string | null
  /** Set when the selection came from a routine chip unchanged. */
  routine: { id: string; name: string } | null
}

interface Props {
  userId: string
  mode: 'start' | 'add'
  /** Mode `add`: exercises already in the workout (shown as IN WORKOUT, disabled). */
  existingIds?: string[]
  /** What the disabled rows say: "IN WORKOUT" (default) or "IN ROUTINE". */
  existingLabel?: string
  /** Keeps the picks, view and search after an accidental close (spec 13 Q5). Omit where the caller has its own unsaved state. */
  memoryKey?: string
  /** Mode start: routine chosen from the START FROM row, passed on with the result. */
  onSubmit: (result: PickResult) => void
}

const ORDINALS = ['1st', '2nd', '3rd']
const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}th`
// NFD makes the search accent-insensitive
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** "Chest · last 80 × 8"; in a group view without the group name. */
function metaOf(e: CatalogExercise, groups: MuscleGroup[], last: LastSets | undefined, showGroup: boolean): string {
  const group = showGroup ? (groups.find((g) => g.key === e.muscleGroup)?.label ?? 'Other') : null
  let detail: string | null = null
  if (e.kind === 'timed') detail = 'Time'
  else if (e.kind === 'cardio') {
    const first = last?.sets[0]
    detail = first ? `last ${formatLastTime(first, e.kind, cardioContext(e))}` : null
  } else {
    const lastSet = last?.sets[last.sets.length - 1]
    detail = lastSet ? `last ${formatLastTime(lastSet, e.kind)}` : null
  }
  return [group, detail].filter(Boolean).join(' · ')
}

// Stable default: a fresh [] on every render would rebuild the tiles every time
const NO_IDS: string[] = []
const NO_ARCHIVED: CatalogExercise[] = []

let measureContext: CanvasRenderingContext2D | null | undefined

/** Width of a text in the font of an element; used to fit the picks summary into one line. */
function textWidth(el: HTMLElement, text: string): number {
  measureContext ??= document.createElement('canvas').getContext('2d')
  if (!measureContext) return 0
  const style = getComputedStyle(el)
  measureContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  return measureContext.measureText(text).width
}

/** Exercise picker of the start sheet, the add sheet and the routine editor (spec 06 §4.3, spec 13 §6.1). */
export function ExercisePicker({ userId, mode, existingIds = NO_IDS, existingLabel = 'IN WORKOUT', memoryKey, onSubmit }: Props) {
  const catalog = useCatalog(userId)
  const today = useToday()
  const bests = useCacheValue(recordsStore, userId)?.byExercise ?? null
  const favourites = useFavourites(userId)
  // Lets the inline form say "archived exercise with this name" (no RESTORE IT here, that stays in the sheets)
  const archivedOwn = useCacheValue(archivedStore, userId)?.rows ?? NO_ARCHIVED

  const [memory] = useState(() => readPickerMemory(memoryKey))
  const [query, setQuery] = useState(memory?.query ?? '')
  const [pickedIds, setSelected] = useState<string[]>(memory?.selected ?? [])
  const [planned, setPlanned] = useState<Record<string, number> | null>(memory?.planned ?? null)
  const [repeatOf, setRepeatOf] = useState<string | null>(memory?.repeatOf ?? null)
  const [routine, setRoutine] = useState<{ id: string; name: string } | null>(memory?.routine ?? null)
  const [creating, setCreating] = useState(false)
  const [announce, setAnnounce] = useState('')

  const { rows, groups, lastSets } = catalog
  // A restored pick whose exercise was archived meanwhile is dropped silently (same rule as REPEAT LAST)
  const selected = useMemo(() => (catalog.status === 'ready' ? pickedIds.filter((id) => rows.some((e) => e.id === id)) : pickedIds), [pickedIds, rows, catalog.status])
  const q = normalize(query.trim())
  const searching = q !== ''
  const browse = useBrowseView(memory?.view ?? HOME_VIEW, searching)
  const { view } = browse

  // Keep the picks, view and search when the picker closes without START / ADD (spec 13 §6.1.8)
  const latest = useRef({ selected, planned, repeatOf, routine, view, query })
  useEffect(() => {
    latest.current = { selected, planned, repeatOf, routine, view, query }
  })
  const submitted = useRef(false)
  useEffect(
    () => () => {
      if (memoryKey && !submitted.current) writePickerMemory(memoryKey, latest.current)
    },
    [memoryKey],
  )

  const visible = useMemo(
    () =>
      rows.filter((e) => {
        if (!q) return true
        const label = groups.find((g) => g.key === e.muscleGroup)?.label ?? 'Other'
        return normalize(e.name).includes(q) || normalize(label).includes(q)
      }),
    [rows, groups, q],
  )

  // Search results: grouped by muscle group in catalog order, "Other" last, alphabetical inside
  const results = useMemo(() => {
    const keys = [...groups.map((g) => g.key), null]
    return keys
      .map((key) => ({
        key,
        label: key ? (groups.find((g) => g.key === key)?.label ?? key) : 'Other',
        items: visible.filter((e) => e.muscleGroup === key).sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((section) => section.items.length > 0)
  }, [groups, visible])

  const favs = useMemo(() => favouriteRows(rows, favourites), [rows, favourites])
  const favIds = useMemo(() => new Set(favs.map((e) => e.id)), [favs])
  const usedRecent = bests === null
  const used = useMemo(
    () => (bests ? mostUsed(rows, bests, today, favIds) : recentFallback(rows, lastSets, favIds)),
    [rows, bests, today, favIds, lastSets],
  )
  const tiles = useMemo(
    () => groupTiles(rows, groups, { pickedIds: selected, excludeIds: mode === 'add' ? existingIds : [], bests }),
    [rows, groups, selected, existingIds, mode, bests],
  )
  const cardioPreview = useMemo(() => {
    const names = catalogOrder(rows.filter((e) => e.kind === 'cardio')).map((e) => e.name)
    return names.length === 0 ? '' : `${names.slice(0, 3).join(' · ')}${names.length > 3 ? ` · +${names.length - 3}` : ''}`
  }, [rows])

  const toggle = (id: string) => {
    setPlanned(null) // a changed selection is no longer "repeat last"
    setRepeatOf(null)
    // A routine start stays a routine start even when the selection is edited (spec 07 §9.4)
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  }

  const existingNames = rows.map((e) => e.name.toLowerCase())
  const exactMatch = rows.some((e) => e.name.toLowerCase() === query.trim().toLowerCase())
  const submit = () => {
    const picked = selected.map((id) => rows.find((e) => e.id === id)).filter((e): e is CatalogExercise => e !== undefined)
    // START / ADD ends the memory of this picker
    submitted.current = true
    if (memoryKey) forgetPickerMemory(memoryKey)
    onSubmit({ exercises: picked, planned, repeatOf, routine })
  }

  // One-line summary of the picks, fitted to the width (V3: plain text swap)
  const summaryRef = useRef<HTMLParagraphElement>(null)
  const [summary, setSummary] = useState('')
  const pickedNames = selected.map((id) => rows.find((e) => e.id === id)?.name).filter((n): n is string => n !== undefined)
  const pickedKey = pickedNames.join('\u0000')
  useLayoutEffect(() => {
    const el = summaryRef.current
    if (!el || pickedNames.length === 0) return setSummary('')
    const fit = () => setSummary(pickSummary(pickedNames, (text) => textWidth(el, text) <= el.clientWidth))
    fit()
    // Rotation or a resized side sheet changes the width
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [pickedKey]) // eslint-disable-line react-hooks/exhaustive-deps -- pickedNames is derived from pickedKey

  // `hideStar`: the FAVOURITES section already says it, so the star would be redundant there
  const row = (e: CatalogExercise, showGroup: boolean, hideStar = false) => {
    const inWorkout = existingIds.includes(e.id)
    const order = selected.indexOf(e.id) + 1
    const favourite = favourites.has(e.id)
    const star = favourite && !hideStar
    const meta = inWorkout ? existingLabel : metaOf(e, groups, lastSets[e.id], showGroup)
    return (
      <li key={e.id}>
        <button
          type="button"
          aria-pressed={order > 0}
          disabled={inWorkout}
          aria-label={`${e.name}${order > 0 ? `, selected, ${ordinal(order)}` : ''}${inWorkout ? `, ${existingLabel.toLowerCase()}` : ''}${favourite ? ', favourite' : ''}`}
          onClick={() => toggle(e.id)}
          className="pressable row-hover flex min-h-14 w-full items-center justify-between gap-3 rounded-m px-1 text-left disabled:opacity-40"
        >
          <span className="flex min-w-0 flex-col">
            <span className="type-title-s flex items-center gap-2 text-text-hi">
              {e.name}
              {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
            </span>
            {meta || star ? (
              <span className="type-body-s text-text-low">
                {star && !inWorkout ? (
                  <span aria-hidden="true" className="text-text-mid">
                    ★{meta ? ' · ' : ''}
                  </span>
                ) : null}
                {meta}
              </span>
            ) : null}
          </span>
          {/* Selection disc: opacity + scale transition; reduced motion keeps the opacity only (index.css) */}
          <span aria-hidden="true" className="relative grid size-7 shrink-0 place-items-center rounded-full border-2 border-surface-3">
            <span
              className={`type-label absolute -inset-0.5 grid place-items-center rounded-full bg-primary text-primary-ink transition-[opacity,transform] duration-(--dur-fast) ease-snappy ${
                order > 0 ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
              }`}
            >
              {order > 0 ? <RollingNumber value={order} /> : null}
            </span>
          </span>
        </button>
      </li>
    )
  }

  const startLabel = mode === 'start' ? 'START WORKOUT' : `ADD ${selected.length === 1 ? '1 EXERCISE' : `${selected.length} EXERCISES`}`
  const tooMany = existingIds.length + selected.length > MAX_EXERCISES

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

  // What the active view lists (group, favourites, all)
  const listView = (() => {
    if (view.kind === 'group') {
      const inGroup = rowsOfGroup(rows, groups, view.key)
      const { done, notDone } = groupRows(inGroup, bests, 'picker')
      const title = view.key === OTHER_KEY ? 'Other' : (groups.find((g) => g.key === view.key)?.label ?? view.key)
      return { title, count: inGroup.length, done, notDone, showGroup: false }
    }
    if (view.kind === 'favourites') return { title: 'FAVOURITES', count: favs.length, done: favs, notDone: [], showGroup: true }
    if (view.kind === 'all') {
      const all = [...rows].sort((a, b) => a.name.localeCompare(b.name))
      return { title: 'ALL EXERCISES', count: all.length, done: all, notDone: [], showGroup: true }
    }
    return null
  })()

  // The create form opens with the group of the view it was started from (spec 13 §6.1.5)
  const createGroup = view.kind === 'group' && view.key !== OTHER_KEY && view.key !== CARDIO_KEY ? view.key : null
  const createKind = view.kind === 'group' && view.key === CARDIO_KEY ? 'cardio' : 'weighted'

  const openTile = (key: string) => browse.open({ kind: 'group', key }, key)

  return (
    <div className="flex flex-col gap-4">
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
          setCreating(false)
        }}
        leading={<SearchIcon />}
      />
      <span className="sr-only" role="status" aria-live="polite">
        {announce || (searching ? `${visible.length} exercises` : '')}
      </span>

      {creating ? (
        <Suspense fallback={<div className="h-48 rounded-m bg-surface-2" aria-busy="true" />}>
          <LazyExerciseForm
            userId={userId}
            initialName={query.trim()}
            groups={groups}
            existingNames={existingNames}
            archivedOwn={archivedOwn}
            onDuplicate={() => (navigator.onLine ? fetchArchivedExercises(userId).then(() => undefined) : Promise.resolve())}
            initialGroup={createGroup}
            initialKind={createKind}
            onCancel={() => setCreating(false)}
            onCreated={(exercise) => {
              catalog.addLocal(exercise)
              setCreating(false)
              setPlanned(null)
              setSelected((s) => [...s, exercise.id])
            }}
          />
        </Suspense>
      ) : (
        <div ref={browse.viewportRef} className="flex flex-col gap-4">
          {searching ? (
            <>
              {results.map((section) => (
                <section key={section.key ?? 'other'} aria-label={section.label}>
                  <h2 className="type-label mb-1 text-text-mid">{section.label.toUpperCase()}</h2>
                  <ul>{section.items.map((e) => row(e, false))}</ul>
                </section>
              ))}
              {visible.length === 0 ? <p className="type-body-m text-text-mid">{`No exercise called "${query.trim()}".`}</p> : null}
              {!exactMatch ? (
                <Button variant="secondary" size="m" onClick={() => setCreating(true)}>
                  CREATE "{query.trim().toUpperCase()}"
                </Button>
              ) : null}
            </>
          ) : listView ? (
            <>
              <GroupHeader title={listView.title} count={listView.count} onBack={browse.back} />
              {listView.count === 0 ? <p className="type-body-m text-text-mid">No exercises here.</p> : null}
              <ul>{listView.done.map((e) => row(e, listView.showGroup))}</ul>
              {listView.notDone.length > 0 ? (
                <section aria-label="Not done yet">
                  {listView.done.length > 0 ? <h3 className="type-label mb-1 text-text-low">NOT DONE YET</h3> : null}
                  <ul>{listView.notDone.map((e) => row(e, false))}</ul>
                </section>
              ) : null}
            </>
          ) : (
            <>
              {mode === 'start' && selected.length === 0 ? (
                <StartFrom
                  userId={userId}
                  rows={rows}
                  groups={groups}
                  onRepeat={(source, picks) => {
                    setSelected(picks.map((p) => p.id))
                    setPlanned(Object.fromEntries(picks.map((p) => [p.id, p.sets])))
                    setRepeatOf(source.workoutId)
                    setRoutine(null)
                    setAnnounce(`${picks.length} exercises selected from your last workout.`)
                  }}
                  onRoutine={(chosen, picks, skipped) => {
                    setSelected(picks.map((p) => p.id))
                    setPlanned(Object.fromEntries(picks.map((p) => [p.id, p.sets])))
                    setRepeatOf(null)
                    setRoutine(chosen)
                    setAnnounce(`${picks.length} ${picks.length === 1 ? 'exercise' : 'exercises'} selected from ${chosen.name}.${skipped > 0 ? ` ${skipped} archived ${skipped === 1 ? 'exercise' : 'exercises'} skipped.` : ''}`)
                  }}
                />
              ) : null}

              {favs.length > 0 ? (
                <section aria-label="Favourites">
                  <h2 className="type-label mb-1 text-text-mid">FAVOURITES</h2>
                  <ul>{favs.slice(0, FAVOURITES_HOME_LIMIT).map((e) => row(e, true, true))}</ul>
                  {favs.length > FAVOURITES_HOME_LIMIT ? (
                    <Button variant="ghost" size="m" data-browse-id="favourites" onClick={() => browse.open({ kind: 'favourites' }, 'favourites')}>
                      ALL FAVOURITES · {favs.length}
                    </Button>
                  ) : null}
                </section>
              ) : null}

              {used.length > 0 ? (
                <section aria-label={usedRecent ? 'Recent exercises' : 'Most used exercises'}>
                  <h2 className="type-label mb-1 text-text-mid">{usedRecent ? 'RECENT' : 'MOST USED'}</h2>
                  <ul>{used.map((e) => row(e, true))}</ul>
                </section>
              ) : null}

              <div className="flex flex-col gap-2">
                <h2 className="type-label text-text-mid">MUSCLE GROUPS</h2>
                <GroupGrid tiles={tiles} mode="picker" cardioPreview={cardioPreview} onOpen={(tile) => openTile(tile.key)} />
              </div>

              <div className="flex justify-center">
                <Button variant="ghost" size="m" data-browse-id="all" onClick={() => browse.open({ kind: 'all' }, 'all')}>
                  ALL EXERCISES A–Z
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Sticky footer with the one primary action */}
      <div className="sticky bottom-0 -mx-(--page-x) flex flex-col gap-1 border-t border-line bg-surface-1 px-(--page-x) pb-1 pt-3">
        {selected.length > 0 ? (
          <p ref={summaryRef} aria-hidden="true" className="type-body-s overflow-hidden whitespace-nowrap text-text-mid">
            {summary}
          </p>
        ) : null}
        <div className="flex gap-2">
          {view.kind !== 'home' && !creating ? (
            <Button variant="secondary" size="l" onClick={browse.back}>
              ‹ GROUPS
            </Button>
          ) : null}
          <Button variant="primary" size="l" className="min-w-0 flex-1" disabled={selected.length === 0 || tooMany} onClick={submit}>
            {mode === 'start' ? (
              <span className="inline-flex items-center gap-2">
                {startLabel}
                {selected.length > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <RollingNumber value={selected.length} />
                  </>
                ) : null}
              </span>
            ) : (
              startLabel
            )}
          </Button>
        </div>
        {tooMany ? <p className="type-body-s text-center text-text-low">{MAX_EXERCISES} exercises max</p> : null}
      </div>
    </div>
  )
}
