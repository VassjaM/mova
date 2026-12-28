import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { RestSlot, type RestState } from '../../components/RestTimer'
import { SetChip } from '../../components/SetChip'
import { Stepper } from '../../components/Stepper'
import { Switch } from '../../components/Switch'
import { formatClock } from '../../lib/format'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { formatDurationTile, formatVolume } from '../workouts/summary'
import { addDays, lockState, weekLabel, weekStartOf } from '../workouts/week'
import { Caption, Note, Section } from './Section'

/** Count-up tiles like the summary (F18); `count` is 3 or 4 tiles. Local fake data only. */
function CountUp({ run, count }: { run: number; count: 3 | 4 }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const tiles = [
    { label: 'VOLUME', value: 4250, text: formatVolume },
    { label: 'SETS', value: 18, text: String },
    { label: 'EXERCISES', value: 5, text: String },
    { label: 'DURATION', value: 52, text: (n: number) => formatDurationTile(n).value },
  ].slice(0, count)

  useGSAP(
    () => {
      const els = gsap.utils.toArray<HTMLElement>('[data-tile]')
      // Reduced motion (spec 06 F18): opacity only, numbers shown at once
      if (reduced) {
        els.forEach((el, i) => {
          const number = el.querySelector<HTMLElement>('[data-number]')
          if (number) number.textContent = tiles[i].text(tiles[i].value)
        })
        return void gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
      }
      els.forEach((el, i) => {
        const number = el.querySelector<HTMLElement>('[data-number]')
        if (!number) return
        const counter = { v: 0 }
        const delay = sequence.focus.headlineDelay + sequence.focus.statDelays[i]
        gsap.fromTo(el, { opacity: 0, y: sequence.focus.rowY }, { opacity: 1, y: 0, duration: duration.base, delay, ease: ease.snappy })
        gsap.to(counter, {
          v: tiles[i].value,
          duration: duration.emphasis,
          delay,
          ease: ease.snappy,
          onUpdate: () => {
            number.textContent = tiles[i].text(Math.round(counter.v))
          },
          onComplete: () => {
            number.textContent = tiles[i].text(tiles[i].value)
          },
        })
      })
    },
    { dependencies: [run, count, reduced], scope: ref },
  )

  return (
    <div ref={ref} className="grid grid-cols-2 gap-x-4 gap-y-6">
      {tiles.map((t) => (
        <div key={t.label} data-tile>
          <span data-number className="type-display-l tabular text-text-hi">
            {t.text(t.value)}
          </span>
          <p className="type-label text-text-mid">{t.label}</p>
        </div>
      ))}
    </div>
  )
}

/** /dev/ui sections of the Focus Flow (spec 06 §11): fake data only, no Supabase. */
export function FocusSection() {
  const [weight, setWeight] = useState(82.5)
  const [reps, setReps] = useState(8)
  const [added, setAdded] = useState(10)
  const [seconds, setSeconds] = useState(45)
  const [rest, setRest] = useState<RestState | null>(null)
  const [selected, setSelected] = useState(0)
  const [run, setRun] = useState(0)
  const [count, setCount] = useState<3 | 4>(3)
  const [tap, setTap] = useState(false)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [draftDate, setDraftDate] = useState(addDays(weekStartOf(today), -2))
  const [nowDate, setNowDate] = useState(today)

  const startRest = (sec: number) => setRest({ endsAt: new Date(Date.now() + sec * 1000).toISOString(), totalSec: sec })
  const adjust = (delta: number) =>
    setRest((r) => (r ? { endsAt: new Date(new Date(r.endsAt).getTime() + delta * 1000).toISOString(), totalSec: r.totalSec + delta } : r))
  // Noon UTC keeps the simulator independent of the viewer's zone
  const state = lockState({ workoutDate: draftDate, timeZone: 'UTC' }, new Date(`${nowDate}T12:00:00Z`))

  return (
    <Section id="focus" title="Focus flow">
      <Caption>Column stepper (drag, tap to type, hold − / +)</Caption>
      <Card>
        <div className="grid grid-cols-2 gap-4">
          <Stepper layout="column" label="WEIGHT" name="weight" unit="KG" unitName="kilograms" value={weight} step={2.5} grid={0.25} max={999.75} editable autoRepeat onChange={setWeight} />
          <Stepper layout="column" label="REPS" name="reps" unit="" unitName="reps" value={reps} step={1} min={1} max={999} editable autoRepeat onChange={setReps} />
        </div>
      </Card>
      <Caption>Compact (+ kg) and time</Caption>
      <Card>
        <div className="flex flex-col gap-4">
          <Stepper layout="compact" label="+ KG" name="extra weight" unit="KG" unitName="kilograms" value={added} step={2.5} grid={0.25} max={500} editable autoRepeat valueText={(v) => `plus ${v} kilograms`} onChange={setAdded} />
          <Stepper label="TIME" name="time" unit="" unitName="seconds" value={seconds} step={5} grid={1} min={5} max={3600} format={formatClock} editable autoRepeat onChange={setSeconds} />
        </div>
      </Card>

      <Caption>Set chips</Caption>
      <div className="flex gap-2 overflow-x-auto">
        {['1 · 80 × 8', '2 · 82.5 × 8', '3 · 82.5 × 6'].map((text, i) => (
          <SetChip key={text} text={text} label={`Set ${i + 1}. Edit.`} selected={selected === i} onClick={() => setSelected(i)} />
        ))}
      </div>

      <Caption>Rest row (times on)</Caption>
      <div className="flex flex-wrap gap-2">
        <Button size="s" variant="secondary" onClick={() => startRest(20)}>
          Start 20 s
        </Button>
        <Button size="s" variant="secondary" onClick={() => setRest(null)}>
          Clear
        </Button>
      </div>
      <div className="h-12">
        <RestSlot rest={rest} onAdjust={adjust} onSkip={() => setRest(null)} onEnd={() => setRest(null)} />
      </div>

      <Caption>Summary count-up</Caption>
      <CountUp run={run} count={count} />
      <div className="flex gap-2">
        <Button size="s" variant="secondary" onClick={() => setRun((r) => r + 1)}>
          Replay
        </Button>
        <Button size="s" variant="secondary" onClick={() => setCount(count === 3 ? 4 : 3)}>
          {count} tiles
        </Button>
      </div>

      <Caption>Switch</Caption>
      <Card>
        <Switch label="Tap to log instead of hold" hint="Hold to log stays safer against accidental sets." checked={tap} onChange={setTap} />
      </Card>

      <Caption>Week lock simulator</Caption>
      <Card>
        <div className="flex flex-col gap-3">
          <label className="type-label flex flex-col gap-1 text-text-mid">
            DATE OF THE FIRST SET
            <input type="date" value={draftDate} onChange={(e) => setDraftDate(e.target.value)} className="type-body-l h-12 rounded-m bg-surface-2 px-4 text-text-hi" />
          </label>
          <label className="type-label flex flex-col gap-1 text-text-mid">
            NOW
            <input type="date" value={nowDate} onChange={(e) => setNowDate(e.target.value)} className="type-body-l h-12 rounded-m bg-surface-2 px-4 text-text-hi" />
          </label>
          <p className="type-body-m text-text-hi">
            {weekLabel(draftDate)} · {state === 'open' ? 'open' : state === 'closed' ? 'closed: save as it is or discard' : 'too late: discard only'}
          </p>
        </div>
      </Card>
      <Note>All values here are local. Nothing is sent to Supabase.</Note>
    </Section>
  )
}
