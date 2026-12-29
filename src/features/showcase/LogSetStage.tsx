import { useRef, useState } from 'react'
import { HoldToLogButton, type HoldToLogHandle } from '../../components/HoldToLogButton'
import { RollingNumber } from '../../components/RollingNumber'
import { SetChip } from '../../components/SetChip'
import { Stepper } from '../../components/Stepper'
import { Switch } from '../../components/Switch'
import { formatNumber } from '../../lib/format'
import { gsap, useGSAP } from '../../lib/gsap'
import { sequence } from '../../lib/motion'
import { REPS_MAX, WEIGHT_GRID, WEIGHT_MAX, WEIGHT_STEP } from '../workouts/suggest'
import { formatVolume } from '../workouts/summary'
import { HOLD_STAGE } from './data'

const { exercise, lastTime, best, sets: SETS, loggedSets, next } = HOLD_STAGE

interface LoggedSet {
  weightKg: number
  reps: number
}

const isRecord = (set: LoggedSet): boolean => set.weightKg > best.weightKg
const short = (set: LoggedSet): string => `${formatNumber(set.weightKg)} × ${set.reps}`

/** M2: the app's own hold-to-log, steppers and set chips on made-up sets. All state is local; RESET remounts it. */
export function LogSetStage() {
  const [logged, setLogged] = useState<LoggedSet[]>(loggedSets)
  const [weightKg, setWeightKg] = useState(next.weightKg)
  const [reps, setReps] = useState(next.reps)
  // Local on purpose: the showcase never touches the saved Tap to log setting
  const [tapToLog, setTapToLog] = useState(false)
  const holdRef = useRef<HoldToLogHandle>(null)
  // True once the last check has played: only then the disc greys out
  const [finished, setFinished] = useState(false)

  const done = logged.length >= SETS
  const current = Math.min(logged.length + 1, SETS)
  const volume = logged.reduce((sum, set) => sum + set.weightKg * set.reps, 0)

  // Announced by the button itself, so it is worked out before the set is added
  const pending = { weightKg, reps }
  const announcement = [
    isRecord(pending) ? `New record: ${formatNumber(weightKg)} kg × ${reps}` : 'Set logged',
    logged.length + 1 >= SETS ? 'All sets logged' : '',
  ]
    .filter(Boolean)
    .join('. ')

  // The check stays a moment, then the disc is ready for the next set (as on the workout screen).
  // A GSAP delay, not a timeout: slow motion must stretch it together with the check it waits for.
  // Scheduled from this effect, not from log(): log() runs inside the button's GSAP context, and
  // two contexts that call each other make GSAP recurse forever when RESET reverts them
  useGSAP(
    () => {
      if (logged.length <= loggedSets.length) return
      gsap.delayedCall(sequence.focus.checkHold, () => {
        holdRef.current?.reset()
        if (logged.length >= SETS) setFinished(true)
      })
    },
    { dependencies: [logged.length] },
  )

  const log = () => {
    if (!done) setLogged((list) => [...list, pending])
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="type-display-s text-text-hi">{exercise}</h3>
          <p className="type-label text-text-mid">
            Set {current} / {SETS}
          </p>
        </div>
        <p className="type-body-s mt-2 text-text-low">
          Last time {short(lastTime)} · Best {short(best)}
        </p>
        <p className="type-body-s text-text-low">Go above {formatNumber(best.weightKg)} kg for a record.</p>
      </div>
      {/* One row each: two large steppers side by side do not fit a phone */}
      <div className="flex flex-col gap-3">
        <Stepper layout="compact" label="KG" name="weight" unit="KG" unitName="kilograms" value={weightKg} step={WEIGHT_STEP} grid={WEIGHT_GRID} max={WEIGHT_MAX} editable autoRepeat onChange={setWeightKg} />
        <Stepper layout="compact" label="REPS" name="reps" unit="" unitName="reps" value={reps} step={1} min={1} max={REPS_MAX} editable autoRepeat onChange={setReps} />
      </div>
      <div className="flex justify-center">
        <HoldToLogButton
          ref={holdRef}
          mode={tapToLog ? 'tap' : 'hold'}
          disabled={finished}
          label={done ? 'All sets logged' : `Log set ${current} of ${SETS}`}
          announcement={announcement}
          helperText={done ? 'All sets logged' : `${tapToLog ? 'Tap' : 'Hold'} to log set ${current}`}
          onComplete={log}
        />
      </div>
      <ul aria-label="Logged sets" className="flex min-h-12 flex-wrap items-center gap-2">
        {logged.map((set, i) => (
          <li key={i}>
            {/* Nothing to edit here, so the chip is inert: disabled keeps its look and swallows the tap */}
            <SetChip
              text={`${short(set)}${isRecord(set) ? ' · PR' : ''}`}
              label={`Set ${i + 1}, ${formatNumber(set.weightKg)} kilograms, ${set.reps} reps${isRecord(set) ? ', personal record' : ''}`}
              record={isRecord(set)}
              enter={i >= loggedSets.length}
              disabled
              onClick={() => {}}
            />
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-3">
        <span className="type-label text-text-mid">Volume</span>
        <span className="type-display-xs flex items-baseline gap-1 text-text-hi">
          <RollingNumber value={volume} format={formatVolume} /> kg
        </span>
      </p>
      <Switch label="Tap to log" checked={tapToLog} onChange={setTapToLog} />
    </div>
  )
}
