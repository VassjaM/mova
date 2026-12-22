/**
 * Mood of the summary header blob (spec 16 §5.4). Its own file so only the summary page (lazy) carries it, not the /today static set.
 */
import type { Mood } from './mood.ts'

export interface SummaryMoodInput {
  /** Week closed or too late to save. */
  closed: boolean
  /** Sets logged (entries of every kind). */
  sets: number
  /** The summary lists NEW RECORDS. */
  hasRecords: boolean
}

export interface SummaryMood {
  /** The face the blob holds after the cheer. */
  face: Mood
  /** Cheer once with the headline (BL7). False = no reward motion. */
  cheer: boolean
  /** Show `wow` for a moment when NEW RECORDS starts, then `face`. */
  recordBeat: boolean
}

/** Spec 16 §5.4. Save outcomes (saved, pending, rejected) never change it, so they are not an input. */
export function summaryMood({ closed, sets, hasRecords }: SummaryMoodInput): SummaryMood {
  if (closed || sets === 0) return { face: 'idle', cheer: false, recordBeat: false }
  return { face: 'happy', cheer: true, recordBeat: hasRecords }
}
