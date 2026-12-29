import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { useDragReorder } from '../../animations/useDragReorder'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { Flip, gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { useSignedIn } from '../auth/useAuth'
import { useCatalog } from '../exercises/useCatalog'
import { moveItem, MAX_ROUTINES, splitOf, topGroups, type Routine } from './next'
import { clearUnsavedEdit } from './RoutineEditorSheet'
import { createFromTemplate, TEMPLATES, type TemplateId } from './templates'
import { deleteRoutine, deleteRoutines, reorderSplit, saveRoutines, useRoutines, type RoutineResult } from './useRoutines'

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
const ICON = { up: 'M6 14l6-6 6 6', down: 'M6 10l6 6 6-6', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01' }

/** Routines and split (spec 07 §4.7). Optional: nothing elsewhere pushes the user here. */
export function RoutinesSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const reduced = useReducedMotion()
  const { userId } = useSignedIn()
  const { openSheet } = useShell()
  const { routines, next } = useRoutines(userId)
  // Reads the cache at once and refreshes it: an old cache has no template slugs, a missing one has no rows
  const catalog = useCatalog(userId)
  const templatesReady = catalog.rows.some((e) => e.userId === null && e.slug !== null)
  const [editing, setEditing] = useState(false)
  const [armed, setArmed] = useState<TemplateId | null>(null)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [announce, setAnnounce] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const splitRef = useRef<HTMLUListElement>(null)
  // F16 Flip for ↑ / ↓ and the glide back after a failed save. Not `pending`: that one moves focus to EDIT.
  const moveFlip = useRef<Flip.FlipState | null>(null)
  const focusMove = useRef<{ id: string; arrow: 'up' | 'down' } | null>(null)
  // Set just before a delete: the rows' positions for the S3 Flip, and where focus goes afterwards (null = EDIT)
  const pending = useRef<{ flip: Flip.FlipState | null; focusId: string | null } | null>(null)
  // True while a template is being created: rows that appear then get the S4 entrance
  const enterNew = useRef(false)
  const knownIds = useRef<Set<string> | null>(null)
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

  const recordRows = () => {
    const rows = splitRef.current?.querySelectorAll('[data-row]')
    if (rows && !reduced) moveFlip.current = Flip.getState(rows)
  }

  // One move for the grip drop, ↑ and ↓. Buttons play the Flip; a drop already sits in its slot.
  const move = (from: number, to: number, viaButton: boolean) => {
    const ids = moveItem(split, from, to).map((r) => r.id)
    if (viaButton) {
      recordRows()
      // a pressed arrow that ends up at the end of the list is disabled: the other arrow takes focus
      if (to === 0) focusMove.current = { id: split[from].id, arrow: 'down' }
      else if (to === split.length - 1) focusMove.current = { id: split[from].id, arrow: 'up' }
    }
    setAnnounce(`${split[from].name} moved to position ${to + 1}`)
    void run(() => reorderSplit(userId, ids, recordRows))
  }

  const splitKey = split.map((r) => r.id).join()
  useDragReorder({ listRef: splitRef, enabled: editing && !busy, orderKey: splitKey, reduced, onDrop: (from, to) => move(from, to, false) })

  // S3 / S4 after the data changed: rows below glide up, new rows come in one after another, then focus
  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      const previous = knownIds.current
      knownIds.current = new Set(routines.map((r) => r.id))
      const fresh = previous && enterNew.current ? routines.filter((r) => !previous.has(r.id)) : []
      const change = pending.current
      pending.current = null
      const glide = moveFlip.current
      moveFlip.current = null
      if (glide) Flip.from(glide, { targets: root.querySelectorAll('[data-split-row]'), duration: duration.base, ease: ease.soft })
      const keep = focusMove.current
      focusMove.current = null
      if (keep) root.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(keep.id)}"] [data-move="${keep.arrow}"]`)?.focus({ preventScroll: true })
      if (change?.flip && !reduced) Flip.from(change.flip, { targets: root.querySelectorAll('[data-flip-id]'), duration: duration.base, ease: ease.soft })
      if (fresh.length > 0) {
        enterNew.current = false
        const rows = fresh.map((r) => root.querySelector(`[data-flip-id="${r.id}"]`)).filter((el): el is Element => el !== null)
        const from = reduced ? { opacity: 0 } : { opacity: 0, y: sequence.progress.rowY }
        gsap.fromTo(rows, from, { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, stagger: reduced ? 0 : duration.stagger, clearProps: 'transform,opacity' })
      }
      if (change) {
        const target = change.focusId ? `[data-routine-name="${change.focusId}"]` : '[data-edit-toggle]'
        root.querySelector<HTMLElement>(target)?.focus({ preventScroll: true })
      }
    },
    { dependencies: [routines, reduced], scope: rootRef, revertOnUpdate: false },
  )

  const fadeOut = (targets: Element[]) => gsap.to(targets, { opacity: 0, duration: duration.fast, ease: ease.snappy }).then()
  const fadeBack = (targets: Element[]) => gsap.set(targets, { clearProps: 'opacity' })

  // S3: the row fades, the rows below glide up
  const deleteRow = async (r: Routine) => {
    const order = [...split, ...others]
    const at = order.findIndex((x) => x.id === r.id)
    const row = rootRef.current?.querySelector(`[data-flip-id="${r.id}"]`)
    if (row) await fadeOut([row])
    const rows = rootRef.current?.querySelectorAll('[data-flip-id]')
    pending.current = { flip: rows && rows.length > 1 ? Flip.getState(rows) : null, focusId: (order[at + 1] ?? order[at - 1])?.id ?? null }
    const result = await run(() => deleteRoutine(userId, r.id))
    if (result !== 'ok') {
      pending.current = null
      if (row) fadeBack([row])
      return
    }
    clearUnsavedEdit(r.id)
    setAnnounce(`${r.name} deleted`)
    if (order.length === 1) setEditing(false)
  }

  // S4: a template replaces the split. Delete the old routines, then create the new ones.
  const template = async (id: TemplateId) => {
    if (split.length > 0 && armed !== id) {
      // First tap arms: the old split's routines get deleted
      setArmed(id)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setArmed(null), sequence.auth.revokeArm * 1000)
      return
    }
    setArmed(null)
    const splitIds = new Set(split.map((r) => r.id))
    const remainingNames = routines.filter((r) => !splitIds.has(r.id)).map((r) => r.name)
    const payload = createFromTemplate(id, catalog.rows, remainingNames)
    if (payload.length === 0) return setError("Couldn't find the exercises for this template.")
    enterNew.current = true
    await run(async () => {
      if (split.length > 0) {
        const oldRows = [...(rootRef.current?.querySelectorAll('[data-split-row]') ?? [])]
        await fadeOut(oldRows)
        const deleted = await deleteRoutines(userId, [...splitIds])
        if (deleted !== 'ok') {
          fadeBack(oldRows)
          return deleted
        }
        split.forEach((r) => clearUnsavedEdit(r.id))
      }
      return (await saveRoutines(userId, payload, true)).result
    })
    enterNew.current = false
  }

  const row = (r: Routine, index: number, inSplit: boolean) => (
    <li key={r.id} data-flip-id={r.id} data-split-row={inSplit || undefined} data-row={inSplit || undefined} data-row-id={r.id} className="flex flex-col rounded-m border-b border-line">
      <div className="flex items-center gap-1">
        {editing && inSplit ? (
          <span
            data-grip
            data-sheet-drag-ignore
            aria-hidden="true"
            className="grid size-12 shrink-0 cursor-grab touch-none place-items-center text-text-low active:cursor-grabbing transition-colors hover:text-text-mid"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d={ICON.grip} />
            </svg>
          </span>
        ) : null}
        <button
          type="button"
          data-routine-name={r.id}
          onClick={() => openSheet('routine', r.id)}
          className="pressable row-hover flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-m px-1 text-left"
        >
          <span className="type-title-s flex items-center gap-2 text-text-hi">
            <span className="truncate">{r.name}</span>
            {inSplit && next?.id === r.id ? <span className="type-label-s rounded-xs border border-text-hi px-1">NEXT</span> : null}
          </span>
          <span className="type-body-s truncate text-text-low">{meta(r)}</span>
        </button>
        {editing ? (
          <>
            {inSplit ? (
              <>
                <Button variant="ghost" size="icon" aria-label={`Move ${r.name} up`} icon={<Icon path={ICON.up} />} disabled={busy || index === 0} data-move="up" onClick={() => move(index, index - 1, true)} />
                <Button variant="ghost" size="icon" aria-label={`Move ${r.name} down`} icon={<Icon path={ICON.down} />} disabled={busy || index === split.length - 1} data-move="down" onClick={() => move(index, index + 1, true)} />
              </>
            ) : null}
            <ArmedButton label="DELETE" armedLabel="TAP AGAIN" ariaLabel={`Delete ${r.name}`} variant="danger" size="s" disabled={busy} onConfirm={() => void deleteRow(r)} />
          </>
        ) : null}
      </div>
    </li>
  )

  // EDIT sits in the heading row of the first section shown
  const editToggle = (
    <Button variant="ghost" size="s" data-edit-toggle aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
      {editing ? 'DONE' : 'EDIT'}
    </Button>
  )

  return (
    <div ref={rootRef} className="flex flex-col gap-5 pb-2">
      {routines.length === 0 ? (
        <p className="type-body-m text-text-mid">
          Optional. Routines are saved exercise lists you can start with one tap. Put them in a split and MOVA suggests the next one. You can always start a workout without one.
        </p>
      ) : null}

      {split.length > 0 ? (
        <section className="flex flex-col gap-1" aria-label="Your split">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-label text-text-mid">YOUR SPLIT</h2>
            {editToggle}
          </div>
          <ul ref={splitRef}>{split.map((r, i) => row(r, i, true))}</ul>
        </section>
      ) : null}

      {others.length > 0 ? (
        <section className="flex flex-col gap-1" aria-label="Other routines">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-label text-text-mid">OTHER ROUTINES</h2>
            {split.length === 0 ? editToggle : null}
          </div>
          <ul>{others.map((r, i) => row(r, i, false))}</ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-2" aria-label="Templates">
        <h2 className="type-label text-text-mid">TEMPLATES</h2>
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <Button key={t.id} variant="secondary" size="s" disabled={busy || full || !templatesReady} onClick={() => void template(t.id)}>
              {armed === t.id ? 'TAP AGAIN: REPLACE SPLIT' : t.label}
            </Button>
          ))}
        </div>
        {split.length > 0 ? <p className="type-body-s text-text-low">A template replaces your split. Its routines are deleted; your workouts keep their history.</p> : null}
      </section>

      {full ? <p className="type-body-s text-text-low">{MAX_ROUTINES} routines max.</p> : null}
      {error ? (
        <p className="type-body-s text-text-mid" role="alert">
          {error}
        </p>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>

      <div className="sticky bottom-0 -mx-(--page-x) border-t border-line bg-surface-1 px-(--page-x) pb-1 pt-3">
        <Button variant="primary" size="l" className="w-full" disabled={full} onClick={() => openSheet('routine', 'new')}>
          NEW ROUTINE
        </Button>
      </div>
    </div>
  )
}
