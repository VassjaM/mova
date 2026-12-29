import { recordHeadline } from '../../progress/records'
import type { DashboardRecord } from './dashboardData'

/** "Heaviest 120 kg × 5": the app's own wording for every record type it has. */
export function recordText({ type, value, reps }: DashboardRecord): string {
  const cardio = type === 'distance'
  return recordHeadline({ type, value, reps }, cardio ? 'cardio' : undefined, cardio ? 'km_pace' : null)
}
