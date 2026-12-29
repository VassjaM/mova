import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { SegmentedControl } from '../../components/SegmentedControl'
import { ExerciseChart } from '../progress/ExerciseChart'
import { RecordsTiles } from '../progress/RecordsTiles'
import { useToday } from '../workouts/useToday'
import { runningRows, squatRows } from './data'

const EXERCISES = [
  { value: 'squat', label: 'Squat' },
  { value: 'running', label: 'Running' },
] as const

type Exercise = (typeof EXERCISES)[number]['value']

/** M5: the app's records tiles and chart on 12 made-up weeks. */
export function ProgressStage() {
  const today = useToday()
  const [exercise, setExercise] = useState<Exercise>('squat')
  // Bumped to mount the chart again, which plays its line draw
  const [play, setPlay] = useState(0)
  // The chart draws and announces when it mounts, so it mounts only once it is on screen
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  const chartRef = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => (exercise === 'squat' ? squatRows(today) : runningRows(today)), [exercise, today])
  const kind = exercise === 'squat' ? 'weighted' : 'cardio'
  const cardioMetric = exercise === 'squat' ? null : 'km_pace'

  useEffect(() => {
    const el = chartRef.current
    if (!el || seen) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setSeen(true)
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [seen])

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl label="Exercise" value={exercise} options={EXERCISES} onChange={setExercise} />
      <RecordsTiles rows={rows} kind={kind} cardioMetric={cardioMetric} />
      {/* The chart's height is reserved, so nothing moves when it arrives */}
      <div ref={chartRef} className="min-h-103 medium:min-h-101">
        {/* The key also starts the chart's metric and range over for the other exercise */}
        {seen ? <ExerciseChart key={`${exercise}-${play}`} rows={rows} kind={kind} today={today} cardioMetric={cardioMetric} /> : null}
      </div>
      <Button variant="ghost" size="s" className="-ml-3 self-start" onClick={() => setPlay((n) => n + 1)}>
        Replay
      </Button>
    </div>
  )
}
