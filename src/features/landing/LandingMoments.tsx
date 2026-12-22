import type { ReactNode } from 'react'
import { Card } from '../../components/Card'
import { ProgressRing } from '../../components/ProgressRing'
import { CROWD_SEEDS, crowdPose } from './demoBlobs'
import { DemoBlob } from './DemoBlob'
import { HoldDemo } from './HoldDemo'

/** Crowd rows (spec 11 §4.2 M3): sizes mixed so it reads as a loose group, not a grid. */
type BlobSize = 's' | 'm' | 'l'
const ROW_SIZES: BlobSize[] = ['l', 'm', 'l', 's', 'm']
const CROWD_ROWS: { sizes: BlobSize[]; shifted?: boolean; first: number }[] = [
  { sizes: ROW_SIZES, first: 0 },
  { sizes: [...ROW_SIZES].reverse(), shifted: true, first: 5 },
  { sizes: [...ROW_SIZES].reverse().slice(0, 4), first: 10 },
]

/** Visual box of a moment: fixed height, so nothing shifts when it animates. */
function Visual({ children, decorative = true }: { children: ReactNode; decorative?: boolean }) {
  return (
    <div aria-hidden={decorative || undefined} className="grid h-44 place-items-center">
      {children}
    </div>
  )
}

function Moment({
  moment,
  index,
  title,
  body,
  visual,
  className = '',
}: {
  moment: string
  index: string
  title: string
  body: string
  visual: ReactNode
  className?: string
}) {
  return (
    <Card data-reveal="" data-moment={moment} className={`flex flex-col gap-3 ${className}`}>
      {visual}
      <p className="type-label-s text-text-low">{index}</p>
      <h3 className="type-display-s text-balance text-text-hi">{title}</h3>
      <p className="type-body-m text-text-mid">{body}</p>
    </Card>
  )
}

/** Crew crowd: 14 overlapping blobs in 3 offset rows (5 / 5 / 4). */
function CrewCrowd() {
  return (
    <div className="flex flex-col items-center">
      {CROWD_ROWS.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className={`flex items-center ${rowIndex > 0 ? '-mt-2' : ''} ${row.shifted ? 'translate-x-6' : ''}`}
        >
          {row.sizes.map((size, column) => {
            const index = row.first + column
            return (
              <DemoBlob
                key={index}
                seed={CROWD_SEEDS[index]!}
                size={size}
                pose={crowdPose(index)}
                surface="surface-1"
                data-blob=""
                data-crowd={index}
                className={column > 0 ? '-ml-2' : ''}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** The five moments (spec 11 §4.2). All numbers are illustrations; nothing is real data. */
export function LandingMoments({
  ringValue,
  ringSnap,
  holdRevealed,
  instant,
}: {
  ringValue: number
  ringSnap: boolean
  holdRevealed: boolean
  /** Return visit: show the end state (gold record) at once. */
  instant: boolean
}) {
  return (
    <div className="card-grid">
      <Moment
        moment="hold"
        index="01 · LOGGING"
        title="ONE HOLD. SET LOGGED."
        body="Weight and reps come pre-filled from last time. Hold the button and the set is in. Try it."
        visual={
          <Visual decorative={false}>
            <HoldDemo revealed={holdRevealed} />
          </Visual>
        }
      />
      <Moment
        moment="ring"
        index="02 · WEEKLY GOAL"
        title="YOUR GOAL. YOUR PACE."
        body="Pick how many workouts a week. The ring fills with every one and starts fresh on Monday."
        visual={
          <Visual>
            <div className="flex items-center gap-4">
              {/* Chalk: gold is reserved for the record below (spec 11 Q7) */}
              <ProgressRing value={ringValue} size="m" snap={ringSnap}>
                2/3
              </ProgressRing>
              <p className="type-label text-text-mid">THIS WEEK</p>
            </div>
          </Visual>
        }
      />
      <Moment
        moment="crew"
        index="03 · CREW"
        title="TRAIN WITH FRIENDS."
        body="Everyone gets their own blob. See how your crew is doing this week. No rankings, no last place: everyone chases their own goal."
        visual={
          <Visual>
            <CrewCrowd />
          </Visual>
        }
      />
      <Moment
        moment="record"
        index="04 · RECORDS"
        title="GOLD MEANS A RECORD."
        body="MOVA stays black and white. Gold shows up only when you beat your best."
        visual={
          <Visual>
            <div className="flex flex-col items-center gap-3">
              <p className="type-label text-text-mid">BENCH PRESS</p>
              <p className="flex items-baseline gap-2">
                <span data-gold-number className={`type-display-xl ${instant ? 'text-accent' : 'text-text-hi'}`}>
                  82.5
                </span>
                <span className="type-label text-text-mid">KG</span>
              </p>
              {/* The only gold on the page: the same badge as NEW PR on the summary */}
              <span data-badge className="type-label-s rounded-xs bg-accent px-2 py-0.5 text-accent-ink">
                NEW RECORD
              </span>
            </div>
          </Visual>
        }
      />
      <Moment
        moment="wrapped"
        index="05 · WRAPPED"
        title="YOUR YEAR, WRAPPED."
        body="Every December MOVA turns your training into a short story you can share."
        className="col-span-full"
        visual={
          <Visual>
            <div className="flex w-full max-w-64 flex-col items-center gap-4">
              <p className="flex items-baseline gap-2">
                <span className="type-display-xl text-text-hi">52</span>
                <span className="type-label text-text-mid">WORKOUTS</span>
              </p>
              {/* Story segments, the first two seen */}
              <div className="flex w-full gap-1.5">
                {[true, true, false, false, false].map((seen, index) => (
                  <span key={index} className={`h-1 flex-1 rounded-full ${seen ? 'bg-primary-text' : 'bg-surface-3'}`} />
                ))}
              </div>
            </div>
          </Visual>
        }
      />
    </div>
  )
}
