/** Shapes of the Wrapped config files (spec 09 §4) and of a built story (§5.2). */
import type { StatFormat } from './stats'

export const LAYOUTS = ['intro', 'big-number', 'ranking', 'chart', 'quote', 'badge', 'outro'] as const
export type Layout = (typeof LAYOUTS)[number]

export const CONDITION_OPS = ['gte', 'gt', 'lte', 'lt', 'eq', 'exists'] as const
export type ConditionOp = (typeof CONDITION_OPS)[number]
export type Conditions = Record<string, Partial<Record<ConditionOp, number | boolean | string>>>

export interface Variant {
  title: string
  subtitle?: string
}

export interface SlideDef {
  id: string
  layout: Layout
  conditions?: Conditions
  /** 1 nice to have, 2 default, 3 core. */
  priority?: 1 | 2 | 3
  group?: string
  gold?: boolean
  variants: Variant[]
  value?: string
  unit?: string
  list?: string
  series?: string
  highlight?: string
  badge?: string
  hero?: string
  footnote?: string
}

export interface ComparisonDef {
  id: string
  kg: number
  one: string
  many: string
}

export interface Rules {
  minWorkouts: number
  demoPersona: string
  maxSlides: number
  minSlides: number
}

export interface WrappedConfig {
  rules: Rules
  slides: SlideDef[]
  comparisons: ComparisonDef[]
}

export interface ThemeDef {
  id: string
  enter: 'rise' | 'wipe' | 'split'
  align: 'start' | 'center'
}

export interface RankRow {
  name: string
  valueText: string
  /** 0..1 relative to the first row. */
  ratio: number
}

export interface Chart {
  kind: 'months' | 'weekdays'
  values: number[]
  labels: string[]
  /** 0-based index of the highlighted bar, or null. */
  highlight: number | null
  /** Text for screen readers (the bars are decoration). */
  summary: string
}

export interface Tile {
  label: string
  raw: number
  text: string
}

/** A slide with every text filled and every number resolved: the player and the share image only draw this. */
export interface ResolvedSlide {
  id: string
  layout: Layout
  gold: boolean
  variantIndex: number
  title: string
  subtitle: string | null
  footnote: string | null
  unit: string | null
  /** big-number hero. */
  value: { raw: number; text: string; format: StatFormat } | null
  /** quote hero text. */
  hero: string | null
  /** badge number inside the medal. */
  badge: string | null
  rows: RankRow[] | null
  chart: Chart | null
  /** outro recap. */
  tiles: Tile[] | null
  /** One sentence for the live region (spec 09 §12). */
  announcement: string
  /** Preview "all slides" only: stat paths that were missing. */
  missing: string[]
}

export interface ReportRow {
  id: string
  layout: Layout
  status: 'shown' | 'dropped'
  reason?: string
  variantIndex?: number
}

export interface Story {
  year: number
  seed: string
  theme: ThemeDef
  slides: ResolvedSlide[]
  report: ReportRow[]
  demo: boolean
}

export interface Fixture {
  id: string
  name: string
  username: string
  userId: string
  /** First edition that offers this persona in the preview (spec 21 §9); missing = all. */
  since?: number
  stats: import('./stats').WrappedStats
}
