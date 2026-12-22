/**
 * Blob faces and the rules that pick them (spec 16 §5). Pure functions only, no React,
 * so /dev/ui and the unit tests can check every rule with fake inputs.
 *
 * Only untinted poses are imported on purpose (spec 16 §5.1): never sad, angry, scared or sick.
 * Imports stay type-only or package-level so `node --test` can load this file.
 */
import { happy, idle, sleepy, surprised, wink, type Expression } from 'blobatar/expression'
import { addDays } from '../workouts/week.ts'

/** Faces that come from data (own mood, crew mood, summary) or from a tap. */
export type Mood = 'idle' | 'happy' | 'sleepy' | 'wink' | 'wow'

/** Looks at a neighbour, used by Crew play only (spec 16 §5.5). Never a data face. */
export type PlayPose = 'glanceUp' | 'glanceDown'

/** Everything the Avatar can wear. */
export type BlobPose = Mood | PlayPose

/** Same values as crew.ts `CrewTag`; repeated here so this file (and its test) imports nothing from the app. */
export type CrewTagName = 'PR' | 'BACK AT IT' | 'ON FIRE' | 'NEW'

/** A data rule, not a motion token: this many days without training = sleepy (spec 16 §5.2). */
export const RESTING_DAYS_OWN = 7

// Round, open eyes shifted up or down: a look, not a feeling (spec 16 §5.5).
// Start values, tuned at the step-1 gate in /dev/ui.
const glance = (edy: number, bdy: number): Expression => ({ ...idle, p: { ...idle.p, edy, bdy } })

const EXPRESSIONS: Record<BlobPose, Expression> = {
  idle,
  happy,
  sleepy,
  wink,
  wow: surprised,
  glanceUp: glance(-2.2, -0.3),
  glanceDown: glance(2.0, 0),
}

/** Every pose in display order. */
export const POSES: readonly BlobPose[] = ['idle', 'happy', 'sleepy', 'wink', 'wow', 'glanceUp', 'glanceDown']

export const expressionOf = (pose: BlobPose): Expression => EXPRESSIONS[pose]

// ---------- own mood (Today, Me) ----------

export interface OwnMoodInput {
  /** The recent list has loaded (fresh or cached). Not ready = never guess. */
  ready: boolean
  /** Weekly goal, null = none. */
  goal: number | null
  /** Workouts this week, the same number as the Today ring. */
  count: number
  /** Newest workout date ('YYYY-MM-DD'), saved or queued. Null = never trained. */
  lastDate: string | null
  /** Device-local date. */
  today: string
  /** The blob was tapped awake in this app session. */
  awake: boolean
}

/** First match wins (spec 16 §5.2). Every face repeats text already on screen. */
export function ownMood({ ready, goal, count, lastDate, today, awake }: OwnMoodInput): Mood {
  if (!ready) return 'idle'
  if (goal !== null && count >= goal) return 'happy'
  if (lastDate !== null && lastDate >= today) return 'happy'
  // Never trained is not sleepy: it needs a last date that is 7+ days old
  if (count === 0 && lastDate !== null && lastDate <= addDays(today, -RESTING_DAYS_OWN) && !awake) return 'sleepy'
  return 'idle'
}

// ---------- crew mood (rows, member sheet) ----------

export interface CrewMoodInput {
  /** `plain` = names-only view, private line or TAKING A BREAK: no data face at all. */
  plain: boolean
  /** The row's computed tag (crew.ts `tagFor`). */
  tag: CrewTagName | null
  /** The sub-line shows "Goal met" (crew.ts `subline(...).goalMet`). */
  goalMet: boolean
  /** False for an older week's cache: counts are not shown, so no face either. */
  showCounts: boolean
}

/** Pure function of what the same row shows as text (spec 16 §5.3). Never sleepy. */
export function crewMood({ plain, tag, goalMet, showCounts }: CrewMoodInput): Mood {
  if (plain || !showCounts) return 'idle'
  if (tag === 'NEW') return 'wink'
  if (tag === 'PR' || tag === 'BACK AT IT' || tag === 'ON FIRE' || goalMet) return 'happy'
  return 'idle'
}

// ---------- summary mood ----------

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
