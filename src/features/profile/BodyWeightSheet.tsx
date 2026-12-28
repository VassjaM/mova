import { useMemo, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { ChartReadout } from '../../components/ChartReadout'
import { StepChart } from '../../components/LineChart'
import { MorphLabel } from '../../components/MorphLabel'
import { RollingNumber } from '../../components/RollingNumber'
import { SegmentedControl } from '../../components/SegmentedControl'
import { SheetBack } from '../../components/SheetBack'
import { useSheetOrigin } from '../../components/sheetOrigin'
import { Stepper } from '../../components/Stepper'
import { TextField } from '../../components/TextField'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { useFlash } from '../../lib/useFlash'
import { rangeStart, type Range } from '../progress/chartData'
import { useSignedIn } from '../auth/useAuth'
import { emitWorkoutsChanged } from '../workouts/outbox'
import { useToday } from '../workouts/useToday'
import { dayMonth, longDate, shortDate, shortDateYear } from '../workouts/week'
import {
  BODY_WEIGHT_MAX,
  BODY_WEIGHT_MIN,
  BODY_WEIGHT_MIN_DATE,
  changeText,
  currentEntry,
  deleteBodyWeightEntry,
  formatKg,
  parseBodyWeight,
  saveBodyWeightEntry,
  useBodyWeightLog,
  type BodyWeightEntry,
  type BodyWeightResult,
} from './bodyWeight'

const PAGE = 30
const RANGES = [
  { value: '3M', label: '3M' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'ALL' },
] as const

const ERRORS: Record<Exclude<BodyWeightResult, 'ok'>, string> = {
  offline: "Couldn't save. Check your connection.",
  failed: "Couldn't save. Check your connection.",
  future: "The date can't be in the future.",
}

const kgText = (kg: number) => `${formatKg(kg)} KG`

/** Body weight sheet (spec 07 §4.9.2): a sparse log, a step chart and the entry list. Owner-only, chalk only. */
export function BodyWeightSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const origin = useSheetOrigin()
  const today = useToday()
  const reduced = useReducedMotion()
  const { entries, known } = useBodyWeightLog(userId)
  const current = currentEntry(entries)

  // ---- form ----
  const [editing, setEditing] = useState<BodyWeightEntry | null>(null)
  const [kg, setKg] = useState<number | null>(null) // stepper value; null = follow the current value
  const [text, setText] = useState('') // first entry, typed
  const [date, setDate] = useState<string | null>(null) // null = today
  const [saving, setSaving] = useState(false)
  const [saved, flashSaved] = useFlash()
  const [error, setError] = useState<string>()
  const formRef = useRef<HTMLFormElement>(null)

  const chosenDate = date ?? today
  const parsed = parseBodyWeight(text)
  const stepperKg = kg ?? editing?.kg ?? current?.kg ?? 70
  const valueKg = entries.length === 0 && editing === null ? (parsed.ok ? parsed.kg : null) : stepperKg
  const collides = entries.some((e) => e.measuredOn === chosenDate && e.measuredOn !== editing?.measuredOn)
  const dateValid = chosenDate >= BODY_WEIGHT_MIN_DATE && chosenDate <= today
  const canSave = valueKg !== null && dateValid && !saving

  const resetForm = () => {
    setEditing(null)
    setKg(null)
    setText('')
    setDate(null)
    setError(undefined)
  }

  const submit = async () => {
    if (!canSave || valueKg === null) return
    setError(undefined)
    setSaving(true)
    const result = await saveBodyWeightEntry(userId, valueKg, chosenDate, editing?.measuredOn ?? null)
    setSaving(false)
    if (result !== 'ok') return setError(ERRORS[result])
    flashSaved()
    resetForm()
    // Volumes of saved workouts follow the log: Today reloads its list (spec 07 §9.7)
    emitWorkoutsChanged()
  }

  const remove = async () => {
    if (!editing) return
    setError(undefined)
    setSaving(true)
    const result = await deleteBodyWeightEntry(userId, editing.measuredOn)
    setSaving(false)
    if (result !== 'ok') return setError(ERRORS[result])
    resetForm()
    emitWorkoutsChanged()
  }

  const startEdit = (entry: BodyWeightEntry) => {
    setEditing(entry)
    setKg(entry.kg)
    setDate(entry.measuredOn)
    setError(undefined)
    formRef.current?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
  }

  // ---- chart ----
  const [range, setRange] = useState<Range | null>(null) // null = the default of this log
  const first = entries[0]?.measuredOn ?? today
  const inYear = entries.filter((e) => e.measuredOn >= rangeStart('1Y', today, first)).length
  const shownRange: Range = range ?? (inYear >= 2 ? '1Y' : 'ALL')
  const from = rangeStart(shownRange, today, first)
  const points = useMemo(() => entries.filter((e) => e.measuredOn >= from).map((e) => ({ x: e.measuredOn, y: e.kg, id: e.measuredOn })), [entries, from])
  const before = entries.filter((e) => e.measuredOn < from)
  const carryIn = shownRange !== 'ALL' && before.length > 0 && points[0]?.x !== from ? before[before.length - 1].kg : null
  const [selected, setSelected] = useState<string | null>(null)
  const selectedId = points.some((p) => p.id === selected) ? selected : (points[points.length - 1]?.id ?? null)
  const selectedIndex = points.findIndex((p) => p.id === selectedId)
  const selectedEntry = selectedIndex >= 0 ? entries.find((e) => e.measuredOn === selectedId) : undefined

  // ---- entry list ----
  const [shown, setShown] = useState(PAGE)
  const newestFirst = [...entries].reverse()

  // B1: the current value rolls; B3: a new or changed row rises in
  const listRef = useRef<HTMLUListElement>(null)
  const seen = useRef<Set<string> | null>(null)
  useGSAP(
    () => {
      const rows = listRef.current?.querySelectorAll<HTMLElement>('[data-entry]')
      if (!rows) return
      const keys = new Set([...rows].map((r) => r.dataset.entry ?? ''))
      const previous = seen.current
      seen.current = keys
      if (!previous) return
      const added = [...rows].filter((r) => !previous.has(r.dataset.entry ?? ''))
      if (added.length === 0) return
      gsap.fromTo(
        added,
        reduced ? { opacity: 0 } : { opacity: 0, y: sequence.progress.rowY },
        { opacity: 1, y: 0, duration: reduced ? duration.fast : duration.base, ease: ease.snappy, clearProps: 'transform,opacity' },
      )
    },
    { dependencies: [entries], scope: listRef, revertOnUpdate: false },
  )

  if (!known && entries.length === 0) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <div className="h-16 rounded-m bg-surface-2" />
        <div className="h-32 rounded-m bg-surface-2" />
      </div>
    )
  }

  const ariaLabel = current
    ? `Body weight, ${points.length} ${points.length === 1 ? 'entry' : 'entries'} in the range, from ${formatKg(points[0]?.y ?? current.kg)} to ${formatKg(points[points.length - 1]?.y ?? current.kg)} kilograms, current ${formatKg(current.kg)} since ${longDate(current.measuredOn).replace(/^\w+ /, '')}`
    : 'Body weight'

  const saveLabel = editing ? 'SAVE CHANGES' : 'SAVE ENTRY'
  const replaceIdle = `REPLACE ${dayMonth(chosenDate).toUpperCase()}`
  const replaceArmed = `TAP AGAIN: REPLACE ${dayMonth(chosenDate).toUpperCase()}`

  return (
    <div className="flex flex-col gap-6 pb-2">
      <SheetBack origin={origin} />

      <div className="flex flex-col gap-1">
        {current ? (
          <>
            <p className="type-display-l tabular flex items-baseline gap-2 text-text-hi">
              <RollingNumber value={current.kg} format={(v) => formatKg(v)} />
              <span className="type-label text-text-mid">KG</span>
            </p>
            <p className="type-body-s text-text-low">since {shortDate(current.measuredOn)}</p>
          </>
        ) : (
          <>
            <p className="type-title-s text-text-hi">No entries yet.</p>
            <p className="type-body-m text-text-mid">Add your weight once. It counts until you enter a new one.</p>
          </>
        )}
        <p className="type-body-s text-text-low">Only you can see it. It counts toward volume on bodyweight exercises.</p>
      </div>

      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!collides) void submit()
        }}
        className="flex flex-col gap-4"
      >
        <p className="type-label text-text-mid">{editing ? `EDIT ENTRY · ${dayMonth(editing.measuredOn).toUpperCase()}` : 'NEW ENTRY'}</p>
        {entries.length === 0 && editing === null ? (
          <TextField
            label="Body weight · kg"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="e.g. 78.5"
            value={text}
            onChange={(e) => setText(e.target.value)}
            error={text.trim() !== '' && !parsed.ok ? `Enter a weight between ${BODY_WEIGHT_MIN} and ${BODY_WEIGHT_MAX} kg.` : undefined}
          />
        ) : (
          <Stepper
            label="KG"
            value={stepperKg}
            step={0.5}
            grid={0.1}
            min={BODY_WEIGHT_MIN}
            max={BODY_WEIGHT_MAX}
            unit="KG"
            unitName="kilograms"
            name="body weight"
            layout="row"
            editable
            autoRepeat
            format={(v) => formatKg(v)}
            onChange={setKg}
          />
        )}
        <TextField
          label="Date"
          type="date"
          min={BODY_WEIGHT_MIN_DATE}
          max={today}
          value={chosenDate}
          onChange={(e) => setDate(e.target.value || null)}
          hint="Change it if you weighed yourself earlier."
        />

        <div className="flex flex-col gap-2">
          {collides ? (
            <ArmedButton
              label={replaceIdle}
              armedLabel={replaceArmed}
              variant="primary"
              size="m"
              className="w-full"
              loading={saving}
              disabled={!canSave}
              onConfirm={() => void submit()}
            />
          ) : (
            <Button type="submit" variant="primary" size="m" className="w-full" loading={saving} disabled={!canSave && !saved}>
              <MorphLabel active={saved} idle={saveLabel} done="SAVED" />
            </Button>
          )}
          {editing ? (
            <>
              <ArmedButton label="DELETE ENTRY" armedLabel="TAP AGAIN TO DELETE" size="s" disabled={saving} onConfirm={() => void remove()} />
              <Button variant="ghost" size="m" className="w-full" onClick={resetForm}>
                CANCEL
              </Button>
            </>
          ) : null}
          {error ? (
            <p className="type-body-s text-text-mid" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <span className="sr-only" role="status" aria-live="polite">
          {saved ? 'Body weight saved' : ''}
        </span>
      </form>

      {current ? (
        <section className="flex flex-col gap-3" aria-label="Chart">
          <SegmentedControl label="Time range" value={shownRange} options={RANGES} onChange={setRange} />
          <ChartReadout
            label={selectedEntry ? shortDate(selectedEntry.measuredOn).toUpperCase() : ''}
            value={selectedEntry ? kgText(selectedEntry.kg) : ''}
            prevLabel="Previous entry"
            nextLabel="Next entry"
            onPrev={selectedIndex > 0 ? () => setSelected(points[selectedIndex - 1].id) : null}
            onNext={selectedIndex >= 0 && selectedIndex < points.length - 1 ? () => setSelected(points[selectedIndex + 1].id) : null}
          />
          <StepChart
            points={points}
            selectedId={selectedId}
            onSelect={setSelected}
            format={(v) => formatKg(v)}
            ariaLabel={ariaLabel}
            carryIn={carryIn}
            extendToToday
            minSpan={4}
            from={from}
            to={today}
            marksKey={`${shownRange}`}
          />
          {entries.length === 1 ? <p className="type-body-s text-text-low">One entry so far. It counts until you add a new one.</p> : null}
        </section>
      ) : null}

      {entries.length > 0 ? (
        <section className="flex flex-col gap-2" aria-label="Entries">
          <h2 className="type-label text-text-mid">ENTRIES</h2>
          <ul ref={listRef}>
            {newestFirst.slice(0, shown).map((entry, i) => {
              const previous = newestFirst[i + 1]
              const change = previous ? changeText(entry.kg, previous.kg) : null
              const meta = `${shortDateYear(entry.measuredOn)} · ${change ?? 'first entry'}`
              const spoken = `${entry.kg} kilograms on ${longDate(entry.measuredOn)}${
                previous ? `, ${change === '±0' ? 'no change' : `${Math.abs(Math.round((entry.kg - previous.kg) * 10) / 10)} ${entry.kg > previous.kg ? 'more' : 'less'} than before`}` : ', first entry'
              }. Edit`
              return (
                <li key={entry.measuredOn} data-entry={entry.measuredOn}>
                  <button
                    type="button"
                    aria-label={spoken}
                    onClick={() => startEdit(entry)}
                    className={`pressable row-hover flex min-h-14 w-full flex-col justify-center rounded-m px-1 text-left ${editing?.measuredOn === entry.measuredOn ? 'bg-surface-2' : ''}`}
                  >
                    <span className="type-title-s tabular text-text-hi">{formatKg(entry.kg)} kg</span>
                    <span className="type-body-s text-text-low">{meta}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {newestFirst.length > shown ? (
            <div>
              <Button variant="secondary" size="m" onClick={() => setShown((n) => n + PAGE)}>
                SHOW MORE
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
