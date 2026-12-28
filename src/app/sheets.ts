import type { ComponentType } from 'react'
import { matchPath } from 'react-router'
import { cachedExerciseName } from '../features/exercises/catalog'
import { memberTitle } from '../features/crew/useCrew'
import { StartSheet } from '../features/workouts/StartSheet'
import { cachedWorkoutTitle } from '../features/workouts/useRecentWorkouts'
import type { TabId } from './tabs'

export type SheetParams = Record<string, string | undefined>
export type SheetComponent = ComponentType<{ tab: TabId; params: SheetParams }>

export interface SheetDef {
  id: 'member' | 'profile' | 'invites' | 'start' | 'workout' | 'goal' | 'body-weight' | 'exercise' | 'exercise-new' | 'exercise-edit' | 'exercises' | 'calendar' | 'routines' | 'routine' | 'cardio' // union grows per phase
  /** React Router pattern relative to the tab. It must start with the id (openSheet builds the URL from it). */
  path: string
  title: (params: SheetParams) => string
  /** Eager component (the start sheet: the primary action on Today never waits). */
  Component?: SheetComponent
  /** Lazy component: SheetHost waits for it before the open animation starts (spec 10 §3.3 step 4). */
  load?: () => Promise<SheetComponent>
  /** Only admins may open it; others are redirected to the tab (RLS protects the data anyway). */
  adminOnly?: boolean
}

export const SHEETS: SheetDef[] = [
  { id: 'member', path: 'member/:username', title: (params) => memberTitle(params.username), load: () => import('../features/crew/MemberSheet').then((m) => m.MemberSheet) },
  { id: 'profile', path: 'profile', title: () => 'Settings', load: () => import('../features/profile/ProfileSheet').then((m) => m.ProfileSheet) },
  { id: 'start', path: 'start', title: () => 'Start workout', Component: StartSheet },
  // The title comes from the cached Today list; until that is known it is just "Workout"
  { id: 'workout', path: 'workout/:id', title: (params) => (params.id && cachedWorkoutTitle(params.id)) || 'Workout', load: () => import('../features/workouts/WorkoutDetailSheet').then((m) => m.WorkoutDetailSheet) },
  { id: 'cardio', path: 'cardio', title: () => 'Log cardio', load: () => import('../features/cardio/CardioSheet').then((m) => m.CardioSheet) },
  { id: 'body-weight', path: 'body-weight', title: () => 'Body weight', load: () => import('../features/profile/BodyWeightSheet').then((m) => m.BodyWeightSheet) },
  { id: 'exercise', path: 'exercise/:id', title: (params) => (params.id && cachedExerciseName(params.id)) || 'Exercise', load: () => import('../features/progress/ExerciseDetailSheet').then((m) => m.ExerciseDetailSheet) },
  { id: 'exercise-new', path: 'exercise-new', title: () => 'New exercise', load: () => import('../features/exercises/ExerciseFormSheets').then((m) => m.ExerciseNewSheet) },
  { id: 'exercise-edit', path: 'exercise-edit/:id', title: () => 'Edit exercise', load: () => import('../features/exercises/ExerciseFormSheets').then((m) => m.ExerciseEditSheet) },
  { id: 'exercises', path: 'exercises', title: () => 'Exercises', load: () => import('../features/progress/ExercisesSheet').then((m) => m.ExercisesSheet) },
  { id: 'calendar', path: 'calendar', title: () => 'Calendar', load: () => import('../features/calendar/CalendarSheet').then((m) => m.CalendarSheet) },
  { id: 'routines', path: 'routines', title: () => 'Routines', load: () => import('../features/routines/RoutinesSheet').then((m) => m.RoutinesSheet) },
  { id: 'routine', path: 'routine/:id', title: (params) => (params.id === 'new' ? 'New routine' : 'Routine'), load: () => import('../features/routines/RoutineEditorSheet').then((m) => m.RoutineEditorSheet) },
  { id: 'goal', path: 'goal', title: () => 'Weekly goal', load: () => import('../features/goals/GoalSheet').then((m) => m.GoalSheet) },
  { id: 'invites', path: 'invites', title: () => 'Invites', load: () => import('../features/invites/InvitesSheet').then((m) => m.InvitesSheet), adminOnly: true },
]

export function matchSheet(splat: string): { def: SheetDef; params: SheetParams } | null {
  for (const def of SHEETS) {
    const match = matchPath({ path: `/${def.path}`, end: true }, `/${splat}`)
    if (match) return { def, params: match.params }
  }
  return null
}

// Sheets that finished loading, so a second open renders at once and works offline
const loadedSheets = new Map<SheetDef['id'], SheetComponent>()

/** The component of a sheet if it is available right now (eager or already loaded). */
export function readySheetComponent(def: SheetDef): SheetComponent | undefined {
  return def.Component ?? loadedSheets.get(def.id)
}

/** Loads a lazy sheet once; resolves with its component. A rejected import is not cached, so TRY AGAIN can retry. */
export async function loadSheet(def: SheetDef): Promise<SheetComponent> {
  const ready = readySheetComponent(def)
  if (ready) return ready
  const component = await def.load!()
  loadedSheets.set(def.id, component)
  return component
}

/** Loads every lazy sheet in the background (prefetch after boot, spec 10 §3.3 step 5). */
export function prefetchSheets(): void {
  for (const def of SHEETS) if (!readySheetComponent(def)) void loadSheet(def).catch(() => {})
}
