import { useEffect, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import type { ExerciseKind, SetValues } from '../exercises/types'
import { formatValues } from '../workouts/suggest'
import { isoWeek, longDate, shortDate } from '../workouts/week'
import { isPrRow, type ProgressRow } from './chartData'
import { fetchSessionSets } from './useExerciseProgress'

const PAGE = 10

/** HISTORY (spec 07 §4.4.1): sessions newest first, each a button that opens the workout. */
export function ExerciseHistory({ exerciseId, kind, rows }: { exerciseId: string; kind: ExerciseKind; rows: readonly ProgressRow[] }) {
  const { openSheet } = useShell()
  const [shown, setShown] = useState(PAGE)
  const [sets, setSets] = useState<Map<string, SetValues[]>>(new Map())
  const newestFirst = [...rows].reverse().slice(0, shown)
  const wanted = newestFirst.map((r) => r.workout_id).filter((id) => !sets.has(id))

  useEffect(() => {
    if (wanted.length === 0) return
    let alive = true
    void fetchSessionSets(exerciseId, wanted).then((fetched) => {
      if (alive && fetched) setSets((current) => new Map([...current, ...fetched]))
    })
    return () => {
      alive = false
    }
  }, [exerciseId, wanted.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="flex flex-col" aria-label="History">
      <h2 className="type-display-s mb-2 text-text-hi">HISTORY</h2>
      {newestFirst.map((row) => {
        const sessionSets = sets.get(row.workout_id)
        const text = sessionSets ? sessionSets.map((s) => formatValues(s, kind)).join(', ') : '…'
        return (
          <button
            key={row.workout_id}
            type="button"
            aria-label={`Workout on ${longDate(row.workout_date)}, ${row.set_count} ${row.set_count === 1 ? 'set' : 'sets'}. Open`}
            onClick={() => openSheet('workout', row.workout_id, { from: { sheet: 'exercise', param: exerciseId } })}
            className="pressable flex w-full flex-col gap-1 rounded-m border-b border-line py-3 text-left"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="type-label text-text-mid">
                {shortDate(row.workout_date).toUpperCase()} · WEEK {isoWeek(row.workout_date).week}
              </span>
              {isPrRow(row) ? <span className="type-label-s rounded-xs border border-text-hi px-1 text-text-hi">PR</span> : null}
            </span>
            <span className="type-body-m tabular text-text-hi">{text}</span>
          </button>
        )
      })}
      {rows.length > shown ? (
        <div className="mt-3">
          <Button variant="secondary" size="m" onClick={() => setShown((n) => n + PAGE)}>
            SHOW MORE
          </Button>
        </div>
      ) : null}
    </section>
  )
}
