/**
 * Distance + time inputs of a cardio entry (spec 12 §6.2.2), shared by the focus screen and the
 * LOG CARDIO sheet. Built on the Stepper: ± with auto-repeat, tap to type, no drag (spec 06 §5.3).
 * A distance of "–" (null) means none; time-only activities show the time alone.
 */
import { Stepper } from '../../components/Stepper'
import type { CardioMetric } from '../exercises/types'
import { describeTime, distanceParts, formatEntryTime } from './format'
import { hasDistance } from './pace'

export interface CardioInputValues {
  distanceM: number | null
  durationSec: number
}

interface CardioInputsProps {
  metric: CardioMetric
  distanceM: number | null
  durationSec: number
  onChange: (values: CardioInputValues) => void
  /** After a tap, a repeat or a typed commit: the moment to persist (like Stepper). */
  onSettled?: (values: CardioInputValues) => void
  /** `column`: two columns for the focus screen and the sheet; `compact`: one row each. */
  size?: 'column' | 'compact'
}

interface DistanceConfig {
  unit: string
  unitName: string
  step: number
  grid: number
  max: number
  /** Stepper value of a distance: km for km metrics (0 = none), metres otherwise. */
  toValue: (m: number | null) => number
  toMetres: (value: number) => number | null
}

function distanceConfig(metric: CardioMetric): DistanceConfig {
  if (metric === 'm_pace100' || metric === 'm_pace500') {
    return {
      unit: 'M',
      unitName: 'metres',
      step: metric === 'm_pace100' ? 25 : 100,
      grid: 1,
      max: 100_000,
      toValue: (m) => m ?? 0,
      toMetres: (v) => (v > 0 ? Math.round(v) : null),
    }
  }
  return {
    unit: 'KM',
    unitName: 'kilometres',
    step: metric === 'km_speed' ? 1 : 0.1,
    grid: 0.01,
    max: 1000,
    toValue: (m) => (m ?? 0) / 1000,
    toMetres: (v) => (v > 0 ? Math.round(v * 1000) : null),
  }
}

export function CardioInputs({ metric, distanceM, durationSec, onChange, onSettled, size = 'column' }: CardioInputsProps) {
  const layout = size === 'compact' ? 'compact' : 'column'
  const timeStepper = (
    <Stepper
      label="TIME"
      name="time"
      unit={hasDistance(metric) ? 'MIN:SEC' : ''}
      unitName="minutes"
      stepText="1 minute"
      value={durationSec}
      step={60}
      grid={1}
      min={0}
      max={86_400}
      layout={hasDistance(metric) ? layout : 'row'}
      editable
      autoRepeat
      timeEntry
      format={formatEntryTime}
      valueText={(v) => (v === 0 ? 'no time' : describeTime(v))}
      onChange={(v) => onChange({ distanceM, durationSec: v })}
      onSettled={(v) => onSettled?.({ distanceM, durationSec: v })}
    />
  )
  if (!hasDistance(metric)) return timeStepper

  const config = distanceConfig(metric)
  return (
    <div className={size === 'compact' ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
      <Stepper
        label="DISTANCE"
        name="distance"
        unit={config.unit}
        unitName={config.unitName}
        value={config.toValue(distanceM)}
        step={config.step}
        grid={config.grid}
        min={0}
        max={config.max}
        layout={layout}
        editable
        autoRepeat
        emptyClears
        format={(v) => (v <= 0 ? '–' : distanceParts(config.toMetres(v) ?? 0, metric).value)}
        valueText={(v) => (v <= 0 ? 'no distance' : `${distanceParts(config.toMetres(v) ?? 0, metric).value} ${config.unitName}`)}
        onChange={(v) => onChange({ distanceM: config.toMetres(v), durationSec })}
        onSettled={(v) => onSettled?.({ distanceM: config.toMetres(v), durationSec })}
      />
      {timeStepper}
    </div>
  )
}
