import type { ComponentType } from 'react'
import { matchPath } from 'react-router'
import { InvitesSheet } from '../features/invites/InvitesSheet'
import { DemoSheet } from '../features/placeholder/DemoSheet'
import { demoTitle } from '../features/placeholder/data'
import { ProfileSheet } from '../features/profile/ProfileSheet'
import type { TabId } from './tabs'

export type SheetParams = Record<string, string | undefined>

export interface SheetDef {
  id: 'demo' | 'profile' | 'invites' // union grows per phase
  /** React Router pattern relative to the tab. It must start with the id (openSheet builds the URL from it). */
  path: string
  title: (params: SheetParams) => string
  Component: ComponentType<{ tab: TabId; params: SheetParams }>
  /** Only admins may open it; others are redirected to the tab (RLS protects the data anyway). */
  adminOnly?: boolean
}

export const SHEETS: SheetDef[] = [
  { id: 'demo', path: 'demo/:param?', title: (params) => demoTitle(params.param), Component: DemoSheet },
  { id: 'profile', path: 'profile', title: () => 'Profile', Component: ProfileSheet },
  { id: 'invites', path: 'invites', title: () => 'Invites', Component: InvitesSheet, adminOnly: true },
]

export function matchSheet(splat: string): { def: SheetDef; params: SheetParams } | null {
  for (const def of SHEETS) {
    const match = matchPath({ path: `/${def.path}`, end: true }, `/${splat}`)
    if (match) return { def, params: match.params }
  }
  return null
}
