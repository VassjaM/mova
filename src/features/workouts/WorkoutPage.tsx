import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { lastPopVisual } from '../../app/historyTransition'
import { markAppReady } from '../../app/splash'
import { SheetShell, type SheetVariant } from '../../components/SheetShell'
import { useLayoutTier } from '../../lib/layout'
import { usePrefs } from '../../lib/prefs'
import { fetchLastSets, readLastSetsCache, readRestSec } from '../exercises/catalog'
import { ExercisePicker, type PickResult } from '../exercises/ExercisePicker'
import { useSignedIn } from '../auth/useAuth'
import { clockText, clockVisible, useElapsed } from './clock'
import {
  DEFAULT_REST_SEC,
  addExercises,
  clearDraft,
  exerciseFromCatalog,
  setCurrent,
  updateDraft,
  useDraft,
} from './draft'
import { FocusScreen } from './FocusScreen'
import { OverviewSheet } from './OverviewSheet'
import { useWeekLock } from './useWeekLock'

type SheetId = 'overview' | 'add'
const SHEET_TITLE: Record<SheetId, string> = { overview: 'Overview', add: 'Add exercises' }

/** A history pop: the browser may already have animated it (spec 03 §2.2). */
function popVariant(): SheetVariant {
  const visual = lastPopVisual()
  return visual === 'browser' ? 'instant' : visual === 'none' ? 'slide' : 'fade'
}

/**
 * /workout, /workout/overview, /workout/add (spec 06 §3.1): the full-screen focus route outside the
 * shell. The overview and add sheets are URL-backed and use the same open/close/history rules as the
 * shell's sheets, on a smaller scale (the shell's SheetHost belongs to the tabs).
 */
export default function WorkoutPage() {
  const { userId } = useSignedIn()
  const draft = useDraft(userId)
  const lock = useWeekLock(draft)
  const location = useLocation()
  const navigate = useNavigate()
  const prefs = usePrefs()
  const compact = useLayoutTier() === 'compact'
  const instantRef = useRef(false)

  // First committed view: the launch splash may leave (a reload on /workout must not keep it)
  useEffect(() => {
    markAppReady()
  }, [])

  const sub = location.pathname.replace(/^\/workout\/?/, '')
  const sheetId: SheetId | null = sub === 'overview' || sub === 'add' ? sub : null

  // Keep the sheet mounted while its exit animation runs, after the URL has lost it
  const [kept, setKept] = useState<SheetId | null>(sheetId)
  const [closeIntent, setCloseIntent] = useState<'slide' | 'drag' | null>(null)
  const [openVariant, setOpenVariant] = useState<SheetVariant>('slide')
  if (sheetId && kept !== sheetId) {
    setKept(sheetId)
    setOpenVariant('slide')
  }
  const shown = sheetId ?? kept
  const open = sheetId !== null

  useEffect(() => {
    const titles: Record<string, string> = { '': 'Workout', overview: 'Overview', add: 'Add exercises' }
    document.title = `${titles[sub] ?? 'Workout'} · MOVA`
  }, [sub])

  const state = location.state as { sheet?: boolean; inApp?: boolean } | null
  const openSheet = (id: SheetId) => {
    // One level only: a sheet swap replaces the entry and keeps whether it was opened in-app
    if (sheetId) navigate(`/workout/${id}`, { replace: true, state: state?.sheet ? { sheet: true, inApp: true } : { inApp: true } })
    else navigate(`/workout/${id}`, { state: { sheet: true, inApp: true } })
  }
  const closeSheet = (intent: 'slide' | 'drag' = 'slide') => {
    if (!sheetId) return
    setCloseIntent(intent)
    if (state?.sheet) navigate(-1)
    else navigate('/workout', { replace: true, state: { inApp: true } })
  }

  if (sub !== '' && !sheetId) return <Navigate to="/workout" replace />
  if (!draft) return <Navigate to="/today" replace />
  // A draft whose week has ended can only be saved as it is or discarded (spec 06 §4.4.6)
  if (lock !== 'open') return <Navigate to="/workout/summary" replace state={{ inApp: true, lockSwitch: true }} />

  const jump = (index: number) => {
    instantRef.current = true
    updateDraft((d) => setCurrent(d, index))
    closeSheet()
  }

  const onAdd = (result: PickResult) => {
    const cache = readLastSetsCache(userId)?.byExercise ?? {}
    const added = result.exercises.map((e) => exerciseFromCatalog(e, cache[e.id], readRestSec(userId, e.id, DEFAULT_REST_SEC)))
    updateDraft((d) => addExercises(d, added))
    closeSheet()
    // Online: refresh "last time" of the new exercises that have no logged sets yet
    const ids = result.exercises.map((e) => e.id)
    if (navigator.onLine) {
      void fetchLastSets(userId, ids).then((fresh) => {
        if (!fresh) return
        updateDraft((d) => ({
          ...d,
          exercises: d.exercises.map((e) => {
            const last = ids.includes(e.exerciseId) && e.sets.length === 0 ? fresh.byExercise[e.exerciseId] : undefined
            return last ? { ...e, last: last.sets, lastDate: last.date } : e
          }),
        }))
      })
    }
  }

  const discard = () => {
    clearDraft()
    navigate('/today', { replace: true })
  }

  return (
    <>
      <FocusScreen draft={draft} userId={userId} sheetOpen={open} onOpenSheet={openSheet} instantRef={instantRef} />
      {shown ? (
        <SheetShell
          open={open}
          title={SHEET_TITLE[shown]}
          presentation={compact ? 'bottom' : 'side'}
          drag={compact}
          openVariant={openVariant}
          closeVariant={closeIntent ? 'slide' : popVariant()}
          onClose={(intent) => closeSheet(intent)}
          onExited={() => {
            setKept(null)
            setCloseIntent(null)
          }}
        >
          {shown === 'overview' ? (
            <OverviewSheet
              draft={draft}
              userId={userId}
              onJump={jump}
              onAdd={() => openSheet('add')}
              onFinish={() => navigate('/workout/summary', { state: { inApp: true } })}
              onDiscard={discard}
              clock={<ClockText startedAt={draft.startedAt} showTimes={prefs.showTimes} />}
            />
          ) : (
            <ExercisePicker userId={userId} mode="add" memoryKey={`add:${draft.id}`} existingIds={draft.exercises.map((e) => e.exerciseId)} onSubmit={onAdd} />
          )}
        </SheetShell>
      ) : null}
    </>
  )
}

/** "24:13 · " in front of the overview header when the clock is visible. */
function ClockText({ startedAt, showTimes }: { startedAt: string; showTimes: boolean }) {
  const visible = clockVisible(startedAt, showTimes)
  const elapsed = useElapsed(startedAt, visible)
  return visible ? <>{clockText(elapsed)} · </> : null
}
