import type { ComponentType } from 'react'
import { matchPath } from 'react-router'
import { GoalSheet } from '../features/goals/GoalSheet'
import { ExerciseDetailSheet } from '../features/progress/ExerciseDetailSheet'
import { CalendarSheet } from '../features/calendar/CalendarSheet'
import { RoutineEditorSheet } from '../features/routines/RoutineEditorSheet'
import { RoutinesSheet } from '../features/routines/RoutinesSheet'
import { InvitesSheet } from '../features/invites/InvitesSheet'
import { cachedExerciseName } from '../features/exercises/catalog'
import { MemberSheet } from '../features/crew/MemberSheet'
import { memberTitle } from '../features/crew/useCrew'
import { BodyWeightSheet } from '../features/profile/BodyWeightSheet'
import { ProfileSheet } from '../features/profile/ProfileSheet'
import { StartSheet } from '../features/workouts/StartSheet'
import { cachedWorkoutTitle } from '../features/workouts/useRecentWorkouts'
import { WorkoutDetailSheet } from '../features/workouts/WorkoutDetailSheet'
import type { TabId } from './tabs'

export type SheetParams = Record<string, string | undefined>

export interface SheetDef {
  id: 'member' | 'profile' | 'invites' | 'start' | 'workout' | 'goal' | 'body-weight' | 'exercise' | 'calendar' | 'routines' | 'routine' // union grows per phase
  /** React Router pattern relative to the tab. It must start with the id (openSheet builds the URL from it). */
  path: string
  title: (params: SheetParams) => string
  Component: ComponentType<{ tab: TabId; params: SheetParams }>
  /** Only admins may open it; others are redirected to the tab (RLS protects the data anyway). */
  adminOnly?: boolean
}

export const SHEETS: SheetDef[] = [
  { id: 'member', path: 'member/:username', title: (params) => memberTitle(params.username), Component: MemberSheet },
  { id: 'profile', path: 'profile', title: () => 'Profile', Component: ProfileSheet },
  { id: 'start', path: 'start', title: () => 'Start workout', Component: StartSheet },
  // The title comes from the cached Today list; until that is known it is just "Workout"
  { id: 'workout', path: 'workout/:id', title: (params) => (params.id && cachedWorkoutTitle(params.id)) || 'Workout', Component: WorkoutDetailSheet },
  { id: 'body-weight', path: 'body-weight', title: () => 'Body weight', Component: BodyWeightSheet },
  { id: 'exercise', path: 'exercise/:id', title: (params) => (params.id && cachedExerciseName(params.id)) || 'Exercise', Component: ExerciseDetailSheet },
  { id: 'calendar', path: 'calendar', title: () => 'Calendar', Component: CalendarSheet },
  { id: 'routines', path: 'routines', title: () => 'Routines', Component: RoutinesSheet },
  { id: 'routine', path: 'routine/:id', title: (params) => (params.id === 'new' ? 'New routine' : 'Routine'), Component: RoutineEditorSheet },
  { id: 'goal', path: 'goal', title: () => 'Weekly goal', Component: GoalSheet },
  { id: 'invites', path: 'invites', title: () => 'Invites', Component: InvitesSheet, adminOnly: true },
]

export function matchSheet(splat: string): { def: SheetDef; params: SheetParams } | null {
  for (const def of SHEETS) {
    const match = matchPath({ path: `/${def.path}`, end: true }, `/${splat}`)
    if (match) return { def, params: match.params }
  }
  return null
}
