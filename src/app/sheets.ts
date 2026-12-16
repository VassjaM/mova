import type { ComponentType } from 'react'
import { matchPath } from 'react-router'
import { DemoSheet } from '../features/placeholder/DemoSheet'
import { demoTitle } from '../features/placeholder/data'
import type { TabId } from './tabs'

export type SheetParams = Record<string, string | undefined>

export interface SheetDef {
  id: 'demo' // union grows per phase
  /** React Router pattern relative to the tab. It must start with the id (openSheet builds the URL from it). */
  path: string
  title: (params: SheetParams) => string
  Component: ComponentType<{ tab: TabId; params: SheetParams }>
}

export const SHEETS: SheetDef[] = [
  { id: 'demo', path: 'demo/:param?', title: (params) => demoTitle(params.param), Component: DemoSheet },
]

export function matchSheet(splat: string): { def: SheetDef; params: SheetParams } | null {
  for (const def of SHEETS) {
    const match = matchPath({ path: `/${def.path}`, end: true }, `/${splat}`)
    if (match) return { def, params: match.params }
  }
  return null
}
