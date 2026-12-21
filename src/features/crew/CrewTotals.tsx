import { useId, useRef } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Card } from '../../components/Card'
import { EmptyValue } from '../../components/EmptyValue'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, SplitText, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { formatVolume } from '../workouts/summary'
import type { CrewTotals as Totals } from './crew'

/** off: plain goals line. static: gold line without animation. play: CW6, the letters build once. */
export type CrewMoment = 'off' | 'static' | 'play'

interface Props {
  totals: Totals
  moment: CrewMoment
  /** False until CW1 starts: the numbers wait at 0 and then count up. */
  counted: boolean
  /** The panel is visible, so a change of the goals line may crossfade (CW6b). */
  animate: boolean
}

function Tile({ label, value, format, counted, animate }: { label: string; value: number; format?: (n: number) => string; counted: boolean; animate: boolean }) {
  return (
    <div className="min-w-0">
      <p className="type-display-m tabular text-text-hi">
        {value > 0 ? <RollingNumber value={counted ? value : 0} format={format} snap={!animate} /> : <EmptyValue />}
      </p>
      <p className="type-label-s text-text-mid">{label}</p>
    </div>
  )
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** CREW THIS WEEK (spec 08 §4.1.2): sharing members only, cooperative framing, never "x of y". */
export function CrewTotals({ totals, moment, counted, animate }: Props) {
  const headingId = useId()
  const momentRef = useRef<HTMLParagraphElement>(null)
  const goalsRef = useRef<HTMLParagraphElement>(null)
  const reduced = useReducedMotion()
  const previous = useRef<CrewMoment>(moment)

  const monday = totals.workouts === 0 && totals.sets === 0 && totals.liftedKg === 0
  const recap =
    totals.lastWeekWorkouts > 0
      ? `Last week: ${plural(totals.lastWeekWorkouts, 'workout', 'workouts')}${totals.lastWeekGoalsMet > 0 ? ` · ${plural(totals.lastWeekGoalsMet, 'goal', 'goals')} met` : ''}`
      : null

  useGSAP(
    () => {
      const before = previous.current
      previous.current = moment
      const gold = momentRef.current
      // CW6b: the gold line went away (goal raised, workout deleted): the goals line fades back in
      if (moment === 'off' && before !== 'off') {
        if (animate && goalsRef.current) gsap.fromTo(goalsRef.current, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
        return
      }
      if (moment !== 'play' || !gold) return
      if (reduced) return void gsap.fromTo(gold, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
      const split = SplitText.create(gold, { type: 'chars' })
      gsap.fromTo(
        split.chars,
        { opacity: 0, scale: sequence.crew.momentLetterScale },
        { opacity: 1, scale: 1, duration: duration.base, stagger: sequence.crew.momentLetterStagger, ease: ease.snappy },
      )
    },
    { dependencies: [moment, reduced], revertOnUpdate: false },
  )

  return (
    <section aria-labelledby={headingId} data-flip-id="totals">
      <Card>
        <div className="flex flex-col gap-3">
          <h2 id={headingId} className="type-label text-text-mid">
            CREW THIS WEEK
          </h2>
          {monday && recap ? <p className="type-body-m text-text-mid">{recap}</p> : null}
          <div className="grid grid-cols-3 gap-3">
            <Tile label="WORKOUTS" value={totals.workouts} counted={counted} animate={animate} />
            <Tile label="SETS" value={totals.sets} counted={counted} animate={animate} />
            <Tile label="KG LIFTED" value={Math.round(totals.liftedKg)} format={formatVolume} counted={counted} animate={animate} />
          </div>
          {moment !== 'off' ? (
            <p ref={momentRef} className="type-display-s text-accent">
              EVERYONE HIT THEIR GOAL
            </p>
          ) : totals.goalsMet > 0 ? (
            <p ref={goalsRef} className="type-body-m text-text-hi">
              {plural(totals.goalsMet, 'goal', 'goals')} met
            </p>
          ) : null}
          {/* Always mounted: a live region that appears together with its text is often not announced */}
          <span className="sr-only" aria-live="polite">
            {moment === 'play' ? 'Everyone in the crew hit their weekly goal' : ''}
          </span>
          {!monday && recap ? <p className="type-body-s text-text-low">{recap}</p> : null}
          <p className="type-body-s text-text-low">Lifted weight only. Bodyweight reps count their extra weight.</p>
        </div>
      </Card>
    </section>
  )
}
