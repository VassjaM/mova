import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { SheetBack } from '../../components/SheetBack'
import { useSheetOrigin } from '../../components/sheetOrigin'
import { openOrigin } from '../../components/sheetOrigin'
import { announce } from '../../lib/announce'
import { useCacheValue } from '../../lib/cacheStore'
import { useOnline } from '../../lib/useOnline'
import { useSignedIn } from '../auth/useAuth'
import { loadRoutines, routinesStore } from '../routines/useRoutines'
import { useRecords } from '../progress/useRecords'
import { useDraft } from '../workouts/draft'
import { useOutbox } from '../workouts/outbox'
import { archivedStore, fetchArchivedExercises } from './catalog'
import { fetchExercise, setExerciseArchived } from './manageExercise'
import { ExerciseForm } from './ExerciseForm'
import { MANAGE_ERROR_TEXT, deleteArmedLabel, deleteNote, exerciseUsage, routinesUsing, usedInLocalWork, type Usage } from './exerciseFormLogic'
import { deleteOwnExercise } from './manageExercise'
import type { CatalogExercise, ExerciseKind } from './types'
import { useCatalog } from './useCatalog'

type SheetProps = { tab: TabId; params: Record<string, string | undefined> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const KINDS: readonly string[] = ['weighted', 'bodyweight', 'timed', 'cardio']
const SKELETON = <div className="h-64 rounded-m bg-surface-2" aria-busy="true" />

const NONE: CatalogExercise[] = []

/** Own archived exercises, read once when online; the name clash check and RESTORE IT need them (spec 18 M8). */
function useArchivedOwn(userId: string): [CatalogExercise[], () => Promise<void>] {
  const archived = useCacheValue(archivedStore, userId)?.rows ?? NONE
  const reload = useCallback(
    () => (navigator.onLine ? fetchArchivedExercises(userId).then(() => undefined) : Promise.resolve()),
    [userId],
  )
  useEffect(() => {
    void reload()
  }, [reload])
  return [archived, reload]
}

/** Back to where the sheet was opened from; a deep link has no origin, so `fallback` (or the tab) is used. */
function useLeave(fallback?: { sheet: 'exercise'; param: string }) {
  const { openSheet, closeSheet } = useShell()
  const origin = useSheetOrigin()
  return useCallback((createdId?: string) => {
    // YOURS highlights the row of a freshly created exercise (spec 18 S2)
    if (origin && createdId && origin.sheet === 'exercises' && origin.search?.includes('view=yours')) openOrigin(openSheet, { ...origin, search: `${origin.search}&created=${createdId}` })
    else if (origin) openOrigin(openSheet, origin)
    else if (fallback) openSheet(fallback.sheet, fallback.param)
    else closeSheet()
  }, [origin, openSheet, closeSheet, fallback])
}

/** Brings an archived exercise back and swaps to its detail (name clash, spec 18 §5.6). */
function useRestoreIt(userId: string, onError: (message: string) => void) {
  const { openSheet } = useShell()
  const origin = useSheetOrigin()
  return useCallback(
    async (archived: CatalogExercise) => {
      const ok = await setExerciseArchived(userId, archived, false)
      if (!ok) return onError(MANAGE_ERROR_TEXT.failed)
      announce(`Restored ${archived.name}`)
      openSheet('exercise', archived.id, { from: origin ?? undefined })
    },
    [userId, onError, openSheet, origin],
  )
}

function Problem({ children, retry }: { children: string; retry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="type-body-m text-text-mid">{children}</p>
      {retry ? (
        <Button variant="secondary" size="m" onClick={retry}>
          TRY AGAIN
        </Button>
      ) : null}
    </div>
  )
}

/** New exercise sheet (spec 18 §6.4). Query: `name`, `group`, `kind` prefill the form. */
export function ExerciseNewSheet(_props: SheetProps) {
  const { userId } = useSignedIn()
  const origin = useSheetOrigin()
  const leave = useLeave()
  const catalog = useCatalog(userId)
  const [archivedOwn, reloadArchived] = useArchivedOwn(userId)
  const [restoreError, setRestoreError] = useState<string>()
  const restoreIt = useRestoreIt(userId, setRestoreError)
  const search = useLocation().search
  // A duplicate may come from another device: the catalog reload covers an active one, the archived read an archived one
  const onDuplicate = async () => {
    catalog.reload()
    await reloadArchived()
  }

  const query = useMemo(() => new URLSearchParams(search), [search])
  const initialKind = (KINDS.includes(query.get('kind') ?? '') ? query.get('kind') : 'weighted') as ExerciseKind
  const wantedGroup = query.get('group')
  const initialGroup = catalog.groups.some((g) => g.key === wantedGroup && g.key !== 'cardio') ? wantedGroup : null
  const ownNames = useMemo(() => catalog.rows.filter((r) => r.userId).map((r) => r.name.toLowerCase()), [catalog.rows])

  if (catalog.groups.length === 0) {
    return catalog.status === 'offline' ? <Problem retry={catalog.reload}>Couldn't load the muscle groups. Check your connection.</Problem> : SKELETON
  }

  return (
    <div className="flex flex-col gap-4 pb-2">
      <SheetBack origin={origin} />
      {restoreError ? (
        <p role="alert" className="type-body-s text-danger">
          {restoreError}
        </p>
      ) : null}
      <ExerciseForm
        layout="sheet"
        userId={userId}
        initialName={(query.get('name') ?? '').slice(0, 40)}
        initialGroup={initialGroup}
        initialKind={initialKind}
        groups={catalog.groups}
        existingNames={ownNames}
        archivedOwn={archivedOwn}
        onRestoreIt={restoreIt}
        onDuplicate={onDuplicate}
        onCancel={() => leave()}
        onCreated={(exercise) => {
          announce(`Created ${exercise.name}`)
          leave(exercise.id)
        }}
      />
    </div>
  )
}

type Loaded = { exercise: CatalogExercise; archived: boolean }

/** Edit exercise sheet (spec 18 §6.4): the form, then the MANAGE section. Own exercises only. */
export function ExerciseEditSheet({ params }: SheetProps) {
  const id = params.id ?? ''
  const { userId } = useSignedIn()
  const origin = useSheetOrigin()
  const leave = useLeave({ sheet: 'exercise', param: id })
  const online = useOnline()
  const catalog = useCatalog(userId)
  const [archivedOwn, reloadArchived] = useArchivedOwn(userId)
  const [restoreError, setRestoreError] = useState<string>()
  const restoreIt = useRestoreIt(userId, setRestoreError)
  const { byExercise, refresh } = useRecords(userId)
  // Same as in the new sheet: refresh what the clash check knows after a server duplicate
  const onDuplicate = async () => {
    catalog.reload()
    await reloadArchived()
  }
  const draft = useDraft(userId)
  const outbox = useOutbox()
  const routines = useCacheValue(routinesStore, userId)?.routines ?? []
  // The DELETE confirmation names the routines it leaves, so the count must not come from a stale cache (spec 18 §5.5)
  useEffect(() => {
    if (navigator.onLine) void loadRoutines(userId)
  }, [userId])

  // The saved exercise; the form only mounts after the fresh read (or a failed one with a cached copy) so it starts from the truth
  const cachedExercise = catalog.rows.find((r) => r.id === id)
  const [fresh, setFresh] = useState<Loaded | null | 'error' | undefined>(undefined)
  const [archivedNow, setArchivedNow] = useState<boolean | null>(null)
  const [serverRefused, setServerRefused] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!UUID.test(id)) return
    let alive = true
    void fetchExercise(id).then((result) => {
      if (alive) setFresh(result)
    })
    return () => {
      alive = false
    }
  }, [id, attempt])

  if (!UUID.test(id) || fresh === null) return <p className="type-body-m text-text-mid">This exercise doesn't exist anymore.</p>
  const loaded: Loaded | null = fresh && fresh !== 'error' ? fresh : fresh === 'error' && cachedExercise ? { exercise: cachedExercise, archived: false } : null
  if (fresh === undefined) return SKELETON
  if (!loaded) return <Problem retry={() => {
        setFresh(undefined)
        setAttempt((n) => n + 1)
      }}>Couldn't load this exercise.</Problem>
  if (loaded.exercise.userId === null) return <p className="type-body-m text-text-mid">Built-in exercises can't be edited.</p>
  if (catalog.groups.length === 0) return catalog.status === 'offline' ? <Problem retry={catalog.reload}>Couldn't load the muscle groups. Check your connection.</Problem> : SKELETON

  const exercise = loaded.exercise
  const archived = archivedNow ?? loaded.archived
  const usage = exerciseUsage({ byExercise, id, inLocalWork: usedInLocalWork(draft, outbox, userId, id), serverRefused })
  const ownNames = catalog.rows.filter((r) => r.userId && r.id !== id).map((r) => r.name.toLowerCase())

  return (
    <div className="flex flex-col gap-6 pb-2">
      <div className="flex flex-col gap-4">
        <SheetBack origin={origin} />
        {restoreError ? (
          <p role="alert" className="type-body-s text-danger">
            {restoreError}
          </p>
        ) : null}
        <ExerciseForm
          layout="sheet"
          userId={userId}
          initialName={exercise.name}
          groups={catalog.groups}
          existingNames={ownNames}
          archivedOwn={archivedOwn.filter((a) => a.id !== id)}
          onRestoreIt={restoreIt}
          onDuplicate={onDuplicate}
          onCancel={() => leave()}
          edit={{
            exercise,
            usage,
            onSaved: () => {
              announce('Saved')
              leave()
            },
            onTypeLocked: () => {
              // Another device logged it meanwhile: lock the type and read the usage again
              setServerRefused(true)
              void refresh()
            },
          }}
        />
      </div>

      <ManageSection
        userId={userId}
        exercise={exercise}
        archived={archived}
        usage={usage}
        online={online}
        routineCount={routinesUsing(routines, id)}
        onArchived={(next) => setArchivedNow(next)}
        onInUse={() => {
          setServerRefused(true)
          void refresh()
        }}
      />
    </div>
  )
}

interface ManageProps {
  userId: string
  exercise: CatalogExercise
  archived: boolean
  usage: Usage
  online: boolean
  routineCount: number
  onArchived: (archived: boolean) => void
  onInUse: () => void
}

/** ARCHIVE / RESTORE and DELETE EXERCISE (spec 18 §6.4.2). Every action needs a connection and is a button. */
function ManageSection({ userId, exercise, archived, usage, online, routineCount, onArchived, onInUse }: ManageProps) {
  const { openSheet } = useShell()
  const titleId = useId()
  const [busy, setBusy] = useState<'archive' | 'delete' | null>(null)
  const [error, setError] = useState<string>()

  const setArchived = async (next: boolean) => {
    setError(undefined)
    setBusy('archive')
    const ok = await setExerciseArchived(userId, exercise, next)
    setBusy(null)
    if (!ok) return setError(MANAGE_ERROR_TEXT.failed)
    onArchived(next)
    announce(`${next ? 'Archived' : 'Restored'} ${exercise.name}`)
  }

  const remove = async () => {
    setError(undefined)
    setBusy('delete')
    const result = await deleteOwnExercise(userId, exercise.id)
    setBusy(null)
    if ('error' in result) {
      setError(result.error === 'failed' ? "Couldn't delete. Check your connection." : MANAGE_ERROR_TEXT[result.error])
      if (result.error === 'in_use') onInUse()
      return
    }
    announce(`Deleted ${exercise.name}`)
    // The exercise is gone: its detail cannot come back, so land in YOURS (spec 18 §6.4.2)
    openSheet('exercises', undefined, { search: '?view=yours&focus=heading' })
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-t border-line pt-4">
      <h3 id={titleId} className="type-label text-text-mid">
        MANAGE
      </h3>

      {!online ? (
        <p role="status" className="type-body-s rounded-m bg-surface-2 px-3.5 py-2.5 text-text-mid">
          You're offline. Archive, restore and delete need a connection.
        </p>
      ) : null}

      <div className="flex flex-col items-start gap-1.5">
        {archived ? (
          <Button variant="secondary" size="s" loading={busy === 'archive'} disabled={!online} onClick={() => void setArchived(false)}>
            RESTORE
          </Button>
        ) : (
          <ArmedButton label="ARCHIVE" armedLabel="TAP AGAIN TO ARCHIVE" variant="ghost" size="s" loading={busy === 'archive'} disabled={!online} onConfirm={() => void setArchived(true)} />
        )}
        <p className="type-body-s text-text-low">{archived ? 'Back in the picker and in its routines.' : 'Hides it from the picker. Routines start without it. Your history stays.'}</p>
      </div>

      <div className="flex flex-col items-start gap-1.5">
        {usage.state === 'never' ? (
          <ArmedButton label="DELETE EXERCISE" armedLabel={deleteArmedLabel(routineCount)} variant="danger" size="s" loading={busy === 'delete'} disabled={!online} onConfirm={() => void remove()} />
        ) : null}
        <p className="type-body-s text-text-low">{deleteNote(usage)}</p>
      </div>

      {error ? (
        <p role="alert" className="type-body-s text-danger">
          {error}
        </p>
      ) : null}
    </section>
  )
}
