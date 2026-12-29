/**
 * Display formats of cardio values (spec 12 §4.2): metric only, "." as decimal separator.
 */
import type { CardioMetric } from '../exercises/types.ts'
import { paceSeconds, speedKmh } from './pace.ts'

const THIN_SPACE = ' '

export const groupThousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, THIN_SPACE)

export type DistanceContext = 'entry' | 'total'

/** "5.20 km", "112.5 km", "1500 m", "12 400 m"; totals "24.6 km", "1 204 km". Empty for time-only metrics. */
export function formatDistance(distanceM: number, metric: CardioMetric, context: DistanceContext = 'entry'): string {
  if (metric === 'time') return ''
  if (metric === 'm_pace100' || metric === 'm_pace500') {
    const metres = Math.round(distanceM)
    return `${metres >= 10_000 ? groupThousands(metres) : metres} m`
  }
  const km = distanceM / 1000
  if (context === 'total') return km >= 1000 ? `${groupThousands(Math.round(km))} km` : `${km.toFixed(1)} km`
  return km >= 100 ? `${km.toFixed(1)} km` : `${km.toFixed(2)} km`
}

/** Number part and unit of a distance, for tiles that show them apart ("12.10" + "KM"). */
export function distanceParts(distanceM: number, metric: CardioMetric, context: DistanceContext = 'entry'): { value: string; unit: string } {
  const text = formatDistance(distanceM, metric, context)
  const cut = text.lastIndexOf(' ')
  return { value: text.slice(0, cut), unit: text.slice(cut + 1) }
}

/** Single entry: "28:30" under one hour, "1:05:00" from one hour. */
export function formatEntryTime(totalSec: number): string {
  const sec = Math.round(totalSec)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Totals: under 60 min "52" + "MIN", from 60 min "1:04" + "H" (same as the DURATION tile, spec 06). */
export function totalTimeParts(totalSec: number): { value: string; unit: string } {
  const minutes = Math.round(totalSec / 60)
  if (minutes < 60) return { value: String(minutes), unit: 'MIN' }
  return { value: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, unit: 'H' }
}

/** "52 MIN" / "3:05 H"; `lower` gives "52 min" / "3:05 h" for running text. */
export function formatTotalTime(totalSec: number, lower = false): string {
  const { value, unit } = totalTimeParts(totalSec)
  return `${value} ${lower ? unit.toLowerCase() : unit}`
}

const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** "5:29 /km", "1:52 /100 m", "2:01 /500 m", rounded to whole seconds. Null without a pace for the metric. */
export function formatPace(durationSec: number, distanceM: number, metric: CardioMetric): string | null {
  const sec = paceSeconds(metric, durationSec, distanceM)
  if (sec === null) return null
  const unit = metric === 'km_pace' ? '/km' : metric === 'm_pace100' ? '/100 m' : '/500 m'
  return `${clock(Math.round(sec))} ${unit}`
}

/** "28.4 km/h". */
export function formatSpeed(durationSec: number, distanceM: number): string | null {
  if (durationSec <= 0 || distanceM <= 0) return null
  return `${speedKmh(durationSec, distanceM).toFixed(1)} km/h`
}

/** The derived line of an entry: pace for pace metrics, speed for km_speed, null without a distance. */
export function formatIntensity(durationSec: number | null, distanceM: number | null | undefined, metric: CardioMetric): string | null {
  if (!durationSec || !distanceM || metric === 'time') return null
  return metric === 'km_speed' ? formatSpeed(durationSec, distanceM) : formatPace(durationSec, distanceM, metric)
}

/** Spoken form of the derived line (spec 12 §12). */
export function describeIntensity(durationSec: number | null, distanceM: number | null | undefined, metric: CardioMetric): string | null {
  if (!durationSec || !distanceM || metric === 'time') return null
  if (metric === 'km_speed') return `Speed ${speedKmh(durationSec, distanceM).toFixed(1)} kilometres per hour`
  const sec = paceSeconds(metric, durationSec, distanceM)
  if (sec === null) return null
  const rounded = Math.round(sec)
  const unit = metric === 'km_pace' ? 'kilometre' : metric === 'm_pace100' ? '100 metres' : '500 metres'
  return `Pace ${Math.floor(rounded / 60)} minutes ${rounded % 60} seconds per ${unit}`
}

/** Spoken time: "28 minutes 30 seconds", "1 hour 5 minutes". */
export function describeTime(totalSec: number): string {
  const sec = Math.round(totalSec)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const parts: string[] = []
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`)
  if (m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`)
  if (s > 0 || parts.length === 0) parts.push(`${s} ${s === 1 ? 'second' : 'seconds'}`)
  return parts.join(' ')
}

/** Spoken distance: "5.2 kilometres", "1500 metres". */
export function describeDistance(distanceM: number, metric: CardioMetric): string {
  if (metric === 'm_pace100' || metric === 'm_pace500') return `${Math.round(distanceM)} metres`
  return `${Number((distanceM / 1000).toFixed(2))} kilometres`
}
