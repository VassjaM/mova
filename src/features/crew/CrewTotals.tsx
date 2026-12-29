import { useId, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Card } from '../../components/Card'
import { EmptyValue } from '../../components/EmptyValue'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, SplitText, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { formatVolume } from '../workouts/summary'
import { cardioRecap, showCardioTile, type CrewTotals as Totals } from './crew'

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

/** Cardio minutes as a number for the tile: under 60 "45" (MIN), from 60 "3:05" (H), same split as totalTimeParts. */
const cardioText = (minutes: number): string => (minutes < 60 ? String(minutes) : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`)

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** CREW THIS WEEK (spec 08 §4.1.2): sharing members only, cooperative framing, never "x of y". */
export function CrewTotals({ totals, moment, counted, animate }: Props) {
  const headingId = useId()
  const momentRef = useRef<HTMLParagraphElement>(null)
  const goalsRef = useRef<HTMLParagraphElement>(null)
  const reduced = useReducedMotion()
  const previous = useRef<CrewMoment>(moment)
  const splitRef = useRef<SplitText | null>(null)

  const cardioTile = showCardioTile(totals)
  const cardioMinutes = Math.round(totals.cardioSec / 60)
  const monday = totals.workouts === 0 && totals.sets === 0 && totals.liftedKg === 0
  const recap =
    totals.lastWeekWorkouts > 0
      ? `Last week: ${plural(totals.lastWeekWorkouts, 'workout', 'workouts')}${totals.lastWeekGoalsMet > 0 ? ` · ${plural(totals.lastWeekGoalsMet, 'goal', 'goals')} met` : ''}${cardioRecap(totals.lastWeekCardioSec)}`
      : null

  // CW6 / CW6b: the goals line and the gold line share one grid cell while they crossfade (spec 10 §7.3).
  // `ghost` keeps the outgoing line mounted until its fade has finished.
  const [prevMoment, setPrevMoment] = useState(moment)
  const [ghost, setGhost] = useState<'goals' | 'gold' | null>(null)
  if (moment !== prevMoment) {
    setPrevMoment(moment)
    if (animate && prevMoment === 'off' && moment === 'play') setGhost('goals')
    else if (animate && prevMoment !== 'off' && moment === 'off') setGhost('gold')
  }
  const showGold = moment !== 'off' || ghost === 'gold'
  const showGoals = totals.goalsMet > 0 && (moment === 'off' || ghost === 'goals')

  useGSAP(
    () => {
      const before = previous.current
      previous.current = moment
      const gold = momentRef.current
      const goals = goalsRef.current
      // Each fade only clears its own ghost, so a newer toggle is never wiped by an older fade
      const clear = (kind: 'goals' | 'gold') => setGhost((g) => (g === kind ? null : g))
      // Opacity only, so reduced motion is identical (spec 10 §10). A running fade continues from where it is.
      const fadeIn = (el: HTMLElement) => {
        const from = gsap.isTweening(el) ? Number(gsap.getProperty(el, 'opacity')) : 0
        gsap.killTweensOf(el)
        gsap.fromTo(el, { opacity: from }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      }
      const fadeOut = (el: HTMLElement, kind: 'goals' | 'gold') => {
        gsap.killTweensOf(el)
        gsap.to(el, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => clear(kind) })
      }
      // CW6b: the gold line went away (goal raised, workout deleted): gold out while the goals line comes in
      if (moment === 'off' && before !== 'off') {
        if (!animate) return
        if (gold) fadeOut(gold, 'gold')
        if (goals) fadeIn(goals)
        if (!gold) clear('gold')
        return
      }
      if (moment !== 'play' || !gold) return
      // CW6: the goals line fades out while the gold line builds (reduced: gold fades in, no scale)
      // Interrupted CW6b: stop the running gold fade and show the line again before it builds
      gsap.killTweensOf(gold)
      gsap.set(gold, { opacity: 1 })
      if (goals) fadeOut(goals, 'goals')
      else clear('goals')
      if (reduced) return void fadeIn(gold)
      splitRef.current?.revert()
      const split = SplitText.create(gold, { type: 'chars' })
      splitRef.current = split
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
          {/* Four tiles need 2 x 2: a five-digit kg total is wider than a quarter of a phone */}
          <div className={cardioTile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-3 gap-3 medium:grid-cols-2'}>
            <Tile label="WORKOUTS" value={totals.workouts} counted={counted} animate={animate} />
            <Tile label="SETS" value={totals.sets} counted={counted} animate={animate} />
            <Tile label="KG LIFTED" value={Math.round(totals.liftedKg)} format={formatVolume} counted={counted} animate={animate} />
            {cardioTile ? <Tile label={cardioMinutes >= 60 ? 'CARDIO H' : 'CARDIO MIN'} value={cardioMinutes} format={cardioText} counted={counted} animate={animate} /> : null}
          </div>
          {showGold || showGoals ? (
            <div className="grid">
              {showGold ? (
                <p ref={momentRef} className="type-display-s col-start-1 row-start-1 text-accent" aria-hidden={ghost === 'gold' ? true : undefined}>
                  EVERYONE HIT THEIR GOAL
                </p>
              ) : null}
              {showGoals ? (
                <p ref={goalsRef} className="type-body-m col-start-1 row-start-1 text-text-hi" aria-hidden={ghost === 'goals' ? true : undefined}>
                  {plural(totals.goalsMet, 'goal', 'goals')} met
                </p>
              ) : null}
            </div>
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
