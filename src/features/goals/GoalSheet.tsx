import { useEffect, useRef, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { ArmedButton } from '../../components/ArmedButton'
import { Button } from '../../components/Button'
import { MorphLabel } from '../../components/MorphLabel'
import { Stepper } from '../../components/Stepper'
import { sequence } from '../../lib/motion'
import { useSignedIn } from '../auth/useAuth'
import { useToday } from '../workouts/useToday'
import { shortDate, weekStartOf } from '../workouts/week'
import { GOAL_DEFAULT, GOAL_MAX, GOAL_MIN } from './goal'
import { saveGoal, useWeeklyGoal } from './useWeeklyGoal'

const ERRORS = {
  offline: "Couldn't save. Check your connection.",
  clock: "Couldn't save. Check your phone's date.",
  failed: "Couldn't save. Check your connection.",
} as const

/** Weekly goal sheet (spec 07 §4.2): 1-7 workouts a week, valid from this week on. */
export function GoalSheet(_props: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId } = useSignedIn()
  const { closeSheet } = useShell()
  const today = useToday()
  const thisWeek = weekStartOf(today)
  const goals = useWeeklyGoal(userId)
  const current = goals.goalOf(thisWeek)
  // The row in effect, so "since 2 Nov" shows the carry-over
  const since = [...goals.rows].filter((r) => r.weekStart <= thisWeek).sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1))[0]?.weekStart

  const [value, setValue] = useState<number | null>(null) // null = untouched, follow the stored goal
  const shown = value ?? current ?? GOAL_DEFAULT
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const finish = (message: string) => {
    setSaved(message)
    // The SAVED label stays a moment, then the sheet closes
    timer.current = setTimeout(() => closeSheet(), sequence.focus.savedHold * 1000)
  }

  const submit = async (target: number | null) => {
    if (saving) return
    setError(undefined)
    setSaving(true)
    const result = await saveGoal(userId, target, thisWeek)
    setSaving(false)
    if (result !== 'ok') return setError(ERRORS[result])
    finish(target === null ? 'Weekly goal removed' : `Weekly goal saved: ${target} workouts a week from this week on`)
  }

  return (
    <div className="flex flex-col gap-5 pb-2">
      <Stepper
        label="WORKOUTS PER WEEK"
        value={shown}
        step={1}
        min={GOAL_MIN}
        max={GOAL_MAX}
        unit=""
        unitName="workouts"
        name="workouts per week"
        layout="row"
        onChange={setValue}
        valueText={(v) => `${v} ${v === 1 ? 'workout' : 'workouts'} per week`}
      />

      <div className="flex flex-col gap-2">
        <p className="type-body-s text-text-low">Monday to Sunday, your local time. Every saved workout counts, whatever you trained.</p>
        <p className="type-body-s text-text-mid">Counts for this week and every week after, until you change it. Earlier weeks keep their goal.</p>
        {current !== null && since ? (
          <p className="type-body-s text-text-low">
            Your goal since {shortDate(since).slice(4)}: {current} a week.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <Button
          variant="primary"
          size="l"
          className="w-full"
          loading={saving}
          disabled={current !== null && shown === current && saved === null}
          onClick={() => void submit(shown)}
        >
          <MorphLabel active={saved !== null} idle="SAVE GOAL" done="SAVED" />
        </Button>
        {current !== null ? (
          <ArmedButton
            label="REMOVE GOAL"
            armedLabel="TAP AGAIN TO REMOVE"
            variant="ghost"
            size="s"
            disabled={saving || saved !== null}
            onConfirm={() => void submit(null)}
          />
        ) : null}
        {error ? (
          <p className="type-body-s text-text-mid" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {saved ?? ''}
      </span>
    </div>
  )
}

