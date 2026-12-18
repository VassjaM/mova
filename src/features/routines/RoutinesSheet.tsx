import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { Button } from '../../components/Button'
import { sequence } from '../../lib/motion'
import { useSignedIn } from '../auth/useAuth'
import { useCatalog } from '../exercises/useCatalog'
import { moveItem, MAX_ROUTINES, splitOf, topGroups, type Routine } from './next'
import { createFromTemplate, TEMPLATES, type TemplateId } from './templates'
import { saveRoutines, setSplitOrder, useRoutines, type RoutineResult } from './useRoutines'

const ERRORS: Record<Exclude<RoutineResult, 'ok'>, string> = {
  offline: "Can't change routines offline.",
  duplicate: 'You already have a routine with this name.',
  limit: `${MAX_ROUTINES} routines max.`,
  gone: 'This routine is gone.',
  failed: "Couldn't save. Check your connection.",
}

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
)
const ICON = { up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', close: 'M6 6l12 12M18 6L6 18' }

/** Routines and split (spec 07 §4.7). Optional: nothing elsewhere pushes the user here. */
export function RoutinesSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const { openSheet } = useShell()
  const { routines, next } = useRoutines(userId)
  // Reads the cache at once and refreshes it: an old cache has no template slugs, a missing one has no rows
  const catalog = useCatalog(userId)
  const templatesReady = catalog.rows.some((e) => e.userId === null && e.slug !== null)
  const [editOrder, setEditOrder] = useState(false)
  const [armed, setArmed] = useState<TemplateId | null>(null)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [moved, setMoved] = useState('')
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const split = splitOf(routines)
  const others = routines.filter((r) => r.rotation === null).sort((a, b) => a.name.localeCompare(b.name))
  const full = routines.length >= MAX_ROUTINES

  const run = async (action: () => Promise<RoutineResult>) => {
    setError(undefined)
    setBusy(true)
    const result = await action()
    setBusy(false)
    if (result !== 'ok') setError(ERRORS[result])
    return result
  }

  const meta = (r: Routine) => {
    const groups = topGroups(r, (id) => catalog.rows.find((e) => e.id === id)?.muscleGroup ?? null, (key) => catalog.groups.find((g) => g.key === key)?.label ?? key)
    return `${r.exercises.length} ${r.exercises.length === 1 ? 'exercise' : 'exercises'}${groups ? ` · ${groups}` : ''}`
  }

  const move = (from: number, to: number) => {
    const ids = moveItem(split, from, to).map((r) => r.id)
    setMoved(`${split[from].name} moved to position ${to + 1}`)
    void run(() => setSplitOrder(userId, ids))
  }

  const template = (id: TemplateId) => {
    if (split.length > 0 && armed !== id) {
      // First tap arms: a new split moves the old routines to OTHER ROUTINES
      setArmed(id)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setArmed(null), sequence.auth.revokeArm * 1000)
      return
    }
    setArmed(null)
    const payload = createFromTemplate(id, catalog.rows, routines.map((r) => r.name))
    if (payload.length === 0) return setError("Couldn't find the exercises for this template.")
    void run(async () => (await saveRoutines(userId, payload, true)).result)
  }

  const row = (r: Routine, index: number, inSplit: boolean) => (
    <li key={r.id} className="flex flex-col border-b border-line">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => openSheet('routine', r.id)}
          className="pressable flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-m px-1 text-left"
        >
          <span className="type-title-s flex items-center gap-2 text-text-hi">
            <span className="truncate">{r.name}</span>
            {inSplit && next?.id === r.id ? <span className="type-label-s rounded-xs border border-text-hi px-1">NEXT</span> : null}
          </span>
          <span className="type-body-s truncate text-text-low">{meta(r)}</span>
        </button>
        {inSplit && editOrder ? (
          <>
            <Button variant="ghost" size="icon" aria-label={`Move ${r.name} up`} icon={<Icon path={ICON.up} />} disabled={busy || index === 0} onClick={() => move(index, index - 1)} />
            <Button variant="ghost" size="icon" aria-label={`Move ${r.name} down`} icon={<Icon path={ICON.down} />} disabled={busy || index === split.length - 1} onClick={() => move(index, index + 1)} />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${r.name} from the split`}
              icon={<Icon path={ICON.close} />}
              disabled={busy}
              onClick={() => void run(() => setSplitOrder(userId, split.filter((s) => s.id !== r.id).map((s) => s.id)))}
            />
          </>
        ) : null}
        {!inSplit ? (
          <Button variant="ghost" size="s" disabled={busy} onClick={() => void run(() => setSplitOrder(userId, [...split.map((s) => s.id), r.id]))}>
            ADD TO SPLIT
          </Button>
        ) : null}
      </div>
    </li>
  )

  return (
    <div className="flex flex-col gap-5 pb-2">
      {routines.length === 0 ? (
        <p className="type-body-m text-text-mid">
          Optional. Routines are saved exercise lists you can start with one tap. Put them in a split and MOVA suggests the next one. You can always start a workout without one.
        </p>
      ) : null}

      {split.length > 0 ? (
        <section className="flex flex-col gap-1" aria-label="Your split">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-label text-text-mid">YOUR SPLIT</h2>
            <Button variant="ghost" size="s" aria-pressed={editOrder} onClick={() => setEditOrder((v) => !v)}>
              {editOrder ? 'DONE' : 'EDIT ORDER'}
            </Button>
          </div>
          <ul>{split.map((r, i) => row(r, i, true))}</ul>
        </section>
      ) : null}

      {others.length > 0 ? (
        <section className="flex flex-col gap-1" aria-label="Other routines">
          <h2 className="type-label text-text-mid">OTHER ROUTINES</h2>
          <ul>{others.map((r, i) => row(r, i, false))}</ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-2" aria-label="Templates">
        <h2 className="type-label text-text-mid">TEMPLATES</h2>
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <Button key={t.id} variant="secondary" size="s" disabled={busy || full || !templatesReady} onClick={() => template(t.id)}>
              {armed === t.id ? 'TAP AGAIN: NEW SPLIT' : t.label}
            </Button>
          ))}
        </div>
      </section>

      {full ? <p className="type-body-s text-text-low">{MAX_ROUTINES} routines max.</p> : null}
      {error ? (
        <p className="type-body-s text-text-mid" role="alert">
          {error}
        </p>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {moved}
      </span>

      <div className="sticky bottom-0 -mx-5 border-t border-line bg-surface-1 px-5 pb-1 pt-3">
        <Button variant="primary" size="l" className="w-full" disabled={full} onClick={() => openSheet('routine', 'new')}>
          NEW ROUTINE
        </Button>
      </div>
    </div>
  )
}
