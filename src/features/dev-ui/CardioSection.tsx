import { useState } from 'react'
import { CardioInputs } from '../cardio/CardioInputs'
import { describeIntensity, formatIntensity } from '../cardio/format'
import { isImplausiblyFast } from '../cardio/pace'
import type { CardioMetric } from '../exercises/types'
import { Caption, Note, Section } from './Section'

const DEMOS: { metric: CardioMetric; label: string; slug: string | null }[] = [
  { metric: 'km_pace', label: 'KM · PACE (Running)', slug: 'running' },
  { metric: 'km_speed', label: 'KM · SPEED (Cycling)', slug: 'cycling' },
  { metric: 'm_pace100', label: 'METRES · PACE /100 M (Swimming)', slug: 'swimming' },
  { metric: 'm_pace500', label: 'METRES · PACE /500 M (Rowing machine)', slug: 'rowing-machine' },
  { metric: 'time', label: 'TIME ONLY (Elliptical)', slug: null },
]

function Demo({ metric, label, slug }: (typeof DEMOS)[number]) {
  const [values, setValues] = useState<{ distanceM: number | null; durationSec: number }>({
    distanceM: metric === 'time' ? null : metric === 'm_pace100' ? 1500 : metric === 'm_pace500' ? 2000 : 5200,
    durationSec: 1710,
  })
  const line = formatIntensity(values.durationSec, values.distanceM, metric)
  const fast = !!values.distanceM && isImplausiblyFast(slug, values.durationSec, values.distanceM)
  return (
    <div className="flex flex-col gap-3 rounded-l bg-surface-1 p-4">
      <Caption>{label}</Caption>
      <CardioInputs metric={metric} distanceM={values.distanceM} durationSec={values.durationSec} onChange={setValues} />
      {/* The derived line is a plain text swap on purpose: it changes on every tap (spec 12 C2) */}
      {line ? (
        <p className="type-label text-center uppercase text-text-mid">
          <span aria-hidden="true">{line}</span>
          <span className="sr-only">{describeIntensity(values.durationSec, values.distanceM, metric)}</span>
        </p>
      ) : (
        <p className="type-label text-center text-text-low">NO PACE WITHOUT A DISTANCE</p>
      )}
      {fast ? <p className="type-body-s text-center text-text-mid">That's very fast. Check distance and time.</p> : null}
    </div>
  )
}

/** Cardio inputs for every metric: time typing, the derived line and the typo hint (spec 12 §6.2). */
export function CardioSection() {
  return (
    <Section id="cardio" title="Cardio">
      <Note>
        Tap the time and type digits: 2830 gives 28:30, 10500 gives 1:05:00. Tap the distance and type 5,2 or 5.2. Minus on the smallest
        step clears the distance. Try 52 km in 28:30 for the typo hint.
      </Note>
      {DEMOS.map((demo) => (
        <Demo key={demo.metric} {...demo} />
      ))}
    </Section>
  )
}
