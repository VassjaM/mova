import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { useCacheValue } from '../../lib/cacheStore'
import { favouriteRows } from '../exercises/browse'
import { archivedStore, refreshArchivedOnce } from '../exercises/catalog'
import { refreshFavouritesOnce, useFavourites } from '../exercises/favourites'
import { allLabel, allLine, favouritesLabel, favouritesLine, trainedRows, yoursLabel } from '../exercises/meTiles'
import { useCatalog } from '../exercises/useCatalog'
import { ownRows, yoursLine } from '../exercises/yours'
import { relativeDate } from '../workouts/week'
import { useToday } from '../workouts/useToday'
import { exerciseMeta } from './exerciseMeta'
import { useRecords } from './useRecords'

/** LATEST rows: 3 on phones, 5 where there is room (spec 18 §6.1, Q4). */
const LATEST_COMPACT = 3
const LATEST_WIDE = 5

/**
 * The block is a container: from a 40rem (640px) main column the LATEST card sits left and the tiles stack right
 * (aside width 320px, gap `--stack-gap`); narrower, it keeps the phone stack. Containment from medium up only, like the other
 * container grids (index.css), so phones never pay for it.
 */
const BLOCK = 'flex flex-col gap-3 medium:[container-type:inline-size]'
const GRID = 'grid gap-3 @min-[40rem]:grid-cols-[minmax(0,1fr)_var(--aside-w)] @min-[40rem]:items-start @min-[40rem]:gap-(--stack-gap)'
const TILES = 'grid max-w-(--action-max) grid-cols-[repeat(2,minmax(0,1fr))] gap-(--stack-gap) @min-[40rem]:max-w-none @min-[40rem]:grid-cols-1'
// Rows 4 and 5 only where the card is beside the tiles
const wideOnly = (i: number) => (i >= LATEST_COMPACT ? 'hidden @min-[40rem]:block' : '')

function Heading({ onNew }: { onNew?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="type-display-s text-text-hi">EXERCISES</h2>
      <Button variant="ghost" size="s" aria-label="New exercise" onClick={onNew}>
        + NEW
      </Button>
    </div>
  )
}

interface TileProps {
  title: string
  line: string
  count: number
  label: string
  wide?: boolean
  onOpen: () => void
}

/** Box look of the group grid, on `--surface-1` because Me sits on `--bg` (spec 18 §6.1). */
function Tile({ title, line, count, label, wide, onOpen }: TileProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onOpen}
      style={{ '--press-scale': 0.98 } as CSSProperties}
      className={`pressable flex w-full min-w-0 items-center justify-between gap-3 rounded-l bg-surface-1 px-(--card-pad-compact) py-3 text-left hover:bg-surface-2 active:bg-surface-2 ${wide ? 'col-span-full min-h-18 @min-[40rem]:min-h-22' : 'min-h-22'}`}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="type-display-xs text-text-hi">{title}</span>
        <span className="type-body-s truncate text-text-low">{line}</span>
      </span>
      <span className="flex w-6 shrink-0 flex-col items-center gap-0.5">
        <span className={`type-label tabular-nums ${count === 0 ? 'text-text-low' : 'text-text-mid'}`}>{count}</span>
        {wide ? (
          <span aria-hidden="true" className="type-title-s text-text-low">
            ›
          </span>
        ) : null}
      </span>
    </button>
  )
}

function Block({ onNew, busy, children }: { onNew?: () => void; busy?: boolean; children: ReactNode }) {
  return (
    <section className={BLOCK} aria-label="Exercises" aria-busy={busy || undefined}>
      <Heading onNew={onNew} />
      <div className={GRID}>{children}</div>
    </section>
  )
}

/** EXERCISES on Me: the latest trained exercises as one card, tiles for FAVOURITES, YOURS and ALL EXERCISES, and + NEW (spec 18 §6.1). */
export function ExerciseList({ userId }: { userId: string }) {
  const { openSheet } = useShell()
  const today = useToday()
  const catalog = useCatalog(userId)
  const records = useRecords(userId)
  const favourites = useFavourites(userId)
  const archived = useCacheValue(archivedStore, userId)?.rows

  // Read once per session next to the records, so the YOURS line is right when the sheet opens
  useEffect(() => {
    refreshArchivedOnce(userId)
    refreshFavouritesOnce(userId)
  }, [userId])

  const byExercise = records.byExercise
  const done = useMemo(() => trainedRows(catalog.rows, byExercise), [catalog.rows, byExercise])
  const favs = useMemo(() => favouriteRows(catalog.rows, favourites), [catalog.rows, favourites])
  const ownCount = useMemo(() => ownRows(catalog.rows).length, [catalog.rows])

  const openNew = () => openSheet('exercise-new')
  const loadingNow = catalog.status === 'loading' || (byExercise === null && catalog.status !== 'offline')
  if (loadingNow) {
    // Same boxes as the real block, so nothing shifts when the data arrive
    return (
      <Block busy onNew={openNew}>
        <div className="flex flex-col gap-2 rounded-l bg-surface-1 px-(--card-pad) py-4">
          <div className="h-4 w-16 rounded-s bg-surface-2" />
          {Array.from({ length: LATEST_WIDE }, (_, i) => (
            <div key={i} className={`h-14 rounded-m bg-surface-2 ${wideOnly(i)}`} />
          ))}
        </div>
        <div className={TILES}>
          <div className="min-h-22 rounded-l bg-surface-1" />
          <div className="min-h-22 rounded-l bg-surface-1" />
          <div className="col-span-full min-h-18 rounded-l bg-surface-1 @min-[40rem]:min-h-22" />
        </div>
      </Block>
    )
  }
  if (catalog.status === 'offline') {
    return (
      <section className="flex flex-col items-start gap-3" aria-label="Exercises">
        <div className="flex w-full items-center justify-between gap-3">
          <h2 className="type-display-s text-text-hi">EXERCISES</h2>
          <Button variant="ghost" size="s" aria-label="New exercise" onClick={openNew}>
            + NEW
          </Button>
        </div>
        <p className="type-body-m text-text-mid">Can't load exercises. Check your connection.</p>
        <Button variant="secondary" size="m" onClick={catalog.reload}>
          TRY AGAIN
        </Button>
      </section>
    )
  }

  const archivedCount = archived?.length ?? 0
  const toView = (view: 'favourites' | 'yours') => () => openSheet('exercises', undefined, { search: `?view=${view}` })

  return (
    <Block onNew={openNew}>
      <div className="rounded-l bg-surface-1 px-(--card-pad) pt-4">
        <h3 className="type-label text-text-mid">LATEST</h3>
        {done.length === 0 ? (
          <p className="type-body-m py-4 text-text-mid">Your exercises show up here after your first workout.</p>
        ) : (
          <ul className="pb-1 medium:max-w-(--measure)">
            {done.slice(0, LATEST_WIDE).map((e, i) => {
              const bests = byExercise?.[e.id]
              return (
                <li key={e.id} className={`${i > 0 ? 'border-t border-line' : ''} ${wideOnly(i)}`}>
                  <button
                    type="button"
                    onClick={() => openSheet('exercise', e.id)}
                    style={{ '--press-scale': 1 } as CSSProperties}
                    className="pressable flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left hover:bg-surface-2 active:bg-surface-2"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="type-title-s flex items-center gap-2 text-text-hi">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{e.name}</span>
                        {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
                      </span>
                      <span className="type-body-s text-text-low">{exerciseMeta(e, bests)}</span>
                    </span>
                    {bests?.lastDate ? <span className="type-body-s shrink-0 text-text-low">{relativeDate(bests.lastDate, today)}</span> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className={TILES}>
        <Tile title="FAVOURITES" line={favouritesLine(favs)} count={favs.length} label={favouritesLabel(favs)} onOpen={favs.length > 0 ? toView('favourites') : () => openSheet('exercises')} />
        <Tile title="YOURS" line={yoursLine(ownCount, archivedCount)} count={ownCount} label={yoursLabel(ownCount, archivedCount)} onOpen={toView('yours')} />
        <Tile wide title="ALL EXERCISES" line={allLine(done.length)} count={catalog.rows.length} label={allLabel(catalog.rows.length, done.length)} onOpen={() => openSheet('exercises')} />
      </div>
    </Block>
  )
}
