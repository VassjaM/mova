/** The per-entry switch of an activity (spec 12 §3, §11.1): OUTDOOR / TREADMILL, OUTDOOR / INDOOR, OPEN WATER / POOL. */
import type { IndoorOption } from '../exercises/types.ts'

/** [false side, true side]; `indoor = true` is the second label. */
export const INDOOR_LABELS: Record<IndoorOption, [string, string]> = {
  treadmill: ['OUTDOOR', 'TREADMILL'],
  indoor_bike: ['OUTDOOR', 'INDOOR'],
  pool: ['OPEN WATER', 'POOL'],
}

/** Value before any history: pool is the default for swimming, outdoor for the rest. */
export const indoorDefault = (option: IndoorOption): boolean => option === 'pool'

/** Lower-case name of a side ("treadmill", "open water"), null when the activity has no switch. */
export function indoorSpoken(option: IndoorOption | null | undefined, indoor: boolean | null | undefined): string | null {
  if (!option || indoor === null || indoor === undefined) return null
  return INDOOR_LABELS[option][indoor ? 1 : 0].toLowerCase()
}

/** Lower-case tag of the non-default side ("treadmill", "indoor", "open water"), null for the default side. */
export function indoorTag(option: IndoorOption | null | undefined, indoor: boolean | null | undefined): string | null {
  if (!option || indoor === null || indoor === undefined) return null
  return indoor === indoorDefault(option) ? null : indoorSpoken(option, indoor)
}
