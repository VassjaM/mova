import { useEffect, useState } from 'react'
import { useShell } from '../../app/ShellContext'
import { Button } from '../../components/Button'
import { formatIntensity } from '../cardio/format'
import { indoorTag } from '../cardio/indoor'
import type { CardioMetric, ExerciseKind, IndoorOption, SetValues } from '../exercises/types'
import { cardioContext, formatCardioEntry, formatValues } from '../workouts/suggest'
import { isoWeek, longDate, shortDate } from '../workouts/week'
import { isPrRow, type ProgressRow } from './chartData'
import { fetchSessionSets } from './useExerciseProgress'

const PAGE = 10

/** HISTORY (spec 07 §4.4.1): sessions newest first, each a button that opens the workout. */
export function ExerciseHistory({
  exerciseId,
  kind,
  rows,
  cardioMetric,
  indoorOption,
}: {
  exerciseId: string
  kind: ExerciseKind
  rows: readonly ProgressRow[]
  cardioMetric?: CardioMetric | null
  indoorOption?: IndoorOption | null
}) {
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
        const cardio = cardioContext({ kind, cardioMetric, indoorOption })
        // cardio: "5.20 km · 28:30 · 5:29 /km" per entry; the switch side shows as a tag
        const text = sessionSets
          ? sessionSets
              .map((s) => (cardio ? [formatCardioEntry(s, cardio, false), formatIntensity(s.durationSec, s.distanceM, cardio.metric)].filter(Boolean).join(' · ') : formatValues(s, kind)))
              .join(', ')
          : '…'
        const tags = cardio && sessionSets ? [...new Set(sessionSets.map((s) => indoorTag(indoorOption, s.indoor)).filter((t): t is string => t !== null))] : []
        return (
          <button
            key={row.workout_id}
            type="button"
            aria-label={`Workout on ${longDate(row.workout_date)}, ${row.set_count} ${row.set_count === 1 ? 'set' : 'sets'}. Open`}
            onClick={() => openSheet('workout', row.workout_id, { from: { sheet: 'exercise', param: exerciseId } })}
            className="pressable row-hover flex w-full flex-col gap-1 rounded-m border-b border-line py-3 text-left"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="type-label text-text-mid">
                {shortDate(row.workout_date).toUpperCase()} · WEEK {isoWeek(row.workout_date).week}
              </span>
              <span className="flex gap-1">
                {tags.map((tag) => (
                  <span key={tag} className="type-label-s rounded-xs border border-line px-1 text-text-mid">
                    {tag.toUpperCase()}
                  </span>
                ))}
                {isPrRow(row) ? <span className="type-label-s rounded-xs border border-text-hi px-1 text-text-hi">PR</span> : null}
              </span>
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
