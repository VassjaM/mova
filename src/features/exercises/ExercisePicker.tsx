import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { RollingNumber } from '../../components/RollingNumber'
import { TextField } from '../../components/TextField'
import { cardioContext, formatLastTime } from '../workouts/suggest'
import { MAX_EXERCISES } from '../workouts/draft'
import { CreateExerciseForm } from './CreateExerciseForm'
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
  /** Mode start: routine chosen from the START FROM row, passed on with the result. */
  onSubmit: (result: PickResult) => void
}

const ORDINALS = ['1st', '2nd', '3rd']
const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}th`
// NFD makes the search accent-insensitive
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mr-2 shrink-0 text-text-mid">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)

function metaOf(e: CatalogExercise, groups: MuscleGroup[], last: LastSets | undefined): string {
  const group = groups.find((g) => g.key === e.muscleGroup)?.label ?? 'Other'
  const lastSet = last?.sets[last.sets.length - 1]
  if (e.kind === 'timed') return `${group} · Time`
  if (e.kind === 'cardio') {
    const first = last?.sets[0]
    return first ? `${group} · last ${formatLastTime(first, e.kind, cardioContext(e))}` : group
  }
  return lastSet ? `${group} · last ${formatLastTime(lastSet, e.kind)}` : group
}

/** Exercise picker of the start sheet and the add sheet (spec 06 §4.3). */
export function ExercisePicker({ userId, mode, existingIds = [], existingLabel = 'IN WORKOUT', onSubmit }: Props) {
  const catalog = useCatalog(userId)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [planned, setPlanned] = useState<Record<string, number> | null>(null)
  const [repeatOf, setRepeatOf] = useState<string | null>(null)
  const [routine, setRoutine] = useState<{ id: string; name: string } | null>(null)
  const [creating, setCreating] = useState(false)
  const [announce, setAnnounce] = useState('')

  const { rows, groups, lastSets } = catalog
  const q = normalize(query.trim())
  const filtering = q !== '' || filter !== null

  const visible = useMemo(
    () =>
      rows.filter((e) => {
        if (filter && e.muscleGroup !== filter) return false
        if (!q) return true
        const label = groups.find((g) => g.key === e.muscleGroup)?.label ?? 'Other'
        return normalize(e.name).includes(q) || normalize(label).includes(q)
      }),
    [rows, groups, q, filter],
  )

  const recent = useMemo(
    () =>
      rows
        .filter((e) => lastSets[e.id]?.date)
        .sort((a, b) => (lastSets[b.id]!.date! > lastSets[a.id]!.date! ? 1 : -1))
        .slice(0, 8),
    [rows, lastSets],
  )

  // Grouped by muscle group in catalog order, "Other" last, alphabetical inside
  const grouped = useMemo(() => {
    const keys = [...groups.map((g) => g.key), null]
    return keys
      .map((key) => ({
        key,
        label: key ? (groups.find((g) => g.key === key)?.label ?? key) : 'Other',
        items: visible.filter((e) => e.muscleGroup === key).sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((section) => section.items.length > 0)
  }, [groups, visible])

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
    onSubmit({ exercises: picked, planned, repeatOf, routine })
  }

  const row = (e: CatalogExercise) => {
    const inWorkout = existingIds.includes(e.id)
    const order = selected.indexOf(e.id) + 1
    return (
      <li key={e.id}>
        <button
          type="button"
          aria-pressed={order > 0}
          disabled={inWorkout}
          aria-label={`${e.name}${order > 0 ? `, selected, ${ordinal(order)}` : ''}${inWorkout ? `, ${existingLabel.toLowerCase()}` : ''}`}
          onClick={() => toggle(e.id)}
          className="pressable flex min-h-14 w-full items-center justify-between gap-3 rounded-m px-1 text-left disabled:opacity-40"
        >
          <span className="flex min-w-0 flex-col">
            <span className="type-title-s flex items-center gap-2 text-text-hi">
              {e.name}
              {e.userId ? <span className="type-label-s text-text-mid">YOURS</span> : null}
            </span>
            <span className="type-body-s text-text-low">{inWorkout ? existingLabel : metaOf(e, groups, lastSets[e.id])}</span>
          </span>
          {/* Selection disc: opacity + scale transition; reduced motion keeps the opacity only (index.css) */}
          <span
            aria-hidden="true"
            className="relative grid size-7 shrink-0 place-items-center rounded-full border-2 border-surface-3"
          >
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
          setQuery(e.target.value)
          setCreating(false)
        }}
        leading={<SearchIcon />}
      />
      <span className="sr-only" role="status" aria-live="polite">
        {announce || (filtering ? `${visible.length} exercises` : '')}
      </span>

      {mode === 'start' && !filtering && selected.length === 0 && !creating ? (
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
            setAnnounce(`${picks.length} ${picks.length === 1 ? "exercise" : "exercises"} selected from ${chosen.name}.${skipped > 0 ? ` ${skipped} archived ${skipped === 1 ? "exercise" : "exercises"} skipped.` : ""}`)
          }}
        />
      ) : null}

      <div className="-mx-(--page-x) flex gap-2 overflow-x-auto px-(--page-x) py-1 medium:mx-0 medium:flex-wrap medium:overflow-visible medium:px-0" data-swipe-ignore>
        <Button variant="secondary" size="s" aria-pressed={filter === null} className={filter === null ? 'bg-surface-3' : ''} onClick={() => setFilter(null)}>
          ALL
        </Button>
        {groups.map((g) => (
          <Button
            key={g.key}
            variant="secondary"
            size="s"
            aria-pressed={filter === g.key}
            className={filter === g.key ? 'bg-surface-3' : ''}
            onClick={() => setFilter(filter === g.key ? null : g.key)}
          >
            {g.label.toUpperCase()}
          </Button>
        ))}
      </div>

      {creating ? (
        <CreateExerciseForm
          userId={userId}
          initialName={query.trim()}
          groups={groups}
          existingNames={existingNames}
          onCancel={() => setCreating(false)}
          onCreated={(exercise) => {
            catalog.addLocal(exercise)
            setCreating(false)
            setPlanned(null)
            setSelected((s) => [...s, exercise.id])
          }}
        />
      ) : (
        <>
          {!filtering && recent.length > 0 ? (
            <section aria-label="Recent exercises">
              <h2 className="type-label mb-1 text-text-mid">RECENT</h2>
              <ul>{recent.map(row)}</ul>
            </section>
          ) : null}

          {grouped.map((section) => (
            <section key={section.key ?? 'other'} aria-label={section.label}>
              <h2 className="type-label mb-1 text-text-mid">{section.label.toUpperCase()}</h2>
              <ul>{section.items.map(row)}</ul>
            </section>
          ))}

          {visible.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="type-body-m text-text-mid">{query.trim() ? `No exercise called "${query.trim()}".` : 'No exercises here.'}</p>
            </div>
          ) : null}

          {query.trim() && !exactMatch ? (
            <Button variant="secondary" size="m" onClick={() => setCreating(true)}>
              CREATE "{query.trim().toUpperCase()}"
            </Button>
          ) : null}
        </>
      )}

      {/* Sticky footer with the one primary action */}
      <div className="sticky bottom-0 -mx-(--page-x) flex flex-col gap-1 border-t border-line bg-surface-1 px-(--page-x) pb-1 pt-3">
        <Button variant="primary" size="l" className="w-full" disabled={selected.length === 0 || tooMany} onClick={submit}>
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
        {tooMany ? <p className="type-body-s text-center text-text-low">{MAX_EXERCISES} exercises max</p> : null}
      </div>
    </div>
  )
}
