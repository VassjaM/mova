import type { CardioMetric } from '../exercises/types'

const METRICS: readonly string[] = ['km_pace', 'km_speed', 'm_pace100', 'm_pace500', 'time']

/** Database metric text to the client type; anything unknown is time only. */
export const toMetric = (value: string | null | undefined): CardioMetric => (value && METRICS.includes(value) ? (value as CardioMetric) : 'time')
