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

/** A library pose with some channels overridden. Same shape and colour, only the face channels move. */
const tuned = (base: Expression, p: Partial<Expression['p']>): Expression => ({ ...base, p: { ...base.p, ...p } })

// The library poses read too timid at 24-64 px on the iPhone (step-1 gate), so the faces are
// exaggerated here as data. Limits, checked over 800 seeds: eyes stay inside the face ellipse
// (reach < 1) and the two eyes keep a gap of 5 viewBox units, so nothing clips or fuses.
// Still friendly: sleepy keeps level bars (tilt 0), nothing tilts or spreads towards sad or angry.
// Old library values in brackets.
const EXPRESSIONS: Record<BlobPose, Expression> = {
  idle,
  // bigger smile: wider, flatter arcs that ride higher (esx 1.72, esy 0.3, tilt 8, edy -1.5, bdy -2.2)
  happy: tuned(happy, { esx: 1.9, esy: 0.26, tilt: 10, edy: -2.0, bdy: -3.0 }),
  // heavier lids, sitting lower (esx 1.14, esy 0.22, edy 2.4, bdy 1.2)
  sleepy: tuned(sleepy, { esx: 1.25, esy: 0.16, edy: 3.2, bdy: 1.8 }),
  // left eye wide open, right eye a clear slit (esx 1.32, esy 0.76, esy2 -0.56, edy -0.6, bdy -1.1)
  wink: tuned(wink, { esx: 1.45, esy: 0.9, esy2: -0.78, edy: -1.0, bdy: -1.6 }),
  // bigger, higher eyes (esx 1.34, esy 1.2, edy -1.05, edx 0.5, bdy -1.4)
  wow: tuned(surprised, { esx: 1.5, esy: 1.42, edy: -1.6, edx: 0.7, bdy: -2.0 }),
  // Round, open eyes shifted far up or down: a look at the neighbour, not a feeling (spec 16 §5.5).
  // Old: edy -2.2 / +2.0, bdy -0.3 / 0. Up also opens the eyes a little, down keeps them as they are.
  glanceUp: tuned(idle, { edy: -4.2, bdy: -0.6, esy: 1.06 }),
  glanceDown: tuned(idle, { edy: 5.0, bdy: 0.4 }),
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
