/** Template filling (spec 09 §4.2, §4.3): `{{path}}` and `{{path|one|many}}` plus a few derived variables. */
import { formatStat, groupThousands, plural } from './format'
import { pickOne, type Rng } from './rng'
import { getStat, STAT_REGISTRY, type WrappedStats } from './stats'
import type { ComparisonDef } from './types'

/** Variables that are not stat paths. */
export const DERIVED_VARIABLES = ['year', 'nextYear', 'name', 'volumeComparison'] as const

export interface TemplateContext {
  stats: WrappedStats
  /** Display name for `{{name}}`; null = unfillable (the demo never uses a name). */
  name: string | null
  /** The comparison picked for this person, or null. */
  comparison: { text: string } | null
}

export type Filled = { ok: true; text: string } | { ok: false; missing: string }

const TOKEN = /\{\{\s*([^{}|]+?)\s*(?:\|([^{}|]*)\|([^{}|]*))?\s*\}\}/g

export interface TemplateToken {
  path: string
  one?: string
  many?: string
}

/** Every `{{…}}` of a template (for the validator). */
export function tokensOf(template: string): TemplateToken[] {
  return [...template.matchAll(TOKEN)].map((m) => ({ path: m[1], one: m[2], many: m[3] }))
}

/** True when `{{` or `}}` is left over after removing the valid tokens (a typo like `{{a|b}}`). */
export function hasStrayBraces(template: string): boolean {
  const rest = template.replace(TOKEN, '')
  return rest.includes('{{') || rest.includes('}}')
}

/** Fills a template. Any null value makes it unfillable: MOVA never shows "{{x}}", "null" or "NaN". */
export function fillTemplate(template: string, ctx: TemplateContext): Filled {
  // An object, so TypeScript does not narrow the flag to null across the callback
  const state: { missing: string | null } = { missing: null }
  const text = template.replace(TOKEN, (_all, path: string, one?: string, many?: string) => {
    if (state.missing) return ''
    const value = derivedValue(path, ctx)
    if (value !== undefined) {
      if (value === null) state.missing = path
      return value ?? ''
    }
    const def = STAT_REGISTRY[path]
    const raw = getStat(ctx.stats, path)
    if (!def || raw === null) {
      state.missing = path
      return ''
    }
    if (one !== undefined && many !== undefined) {
      if (typeof raw !== 'number') {
        state.missing = path
        return ''
      }
      return plural(raw, one, many)
    }
    const formatted = formatStat(def.format, raw)
    if (formatted === null) state.missing = path
    return formatted ?? ''
  })
  return state.missing ? { ok: false, missing: state.missing } : { ok: true, text }
}

/** string = value, null = known variable without a value, undefined = not a derived variable. */
function derivedValue(path: string, ctx: TemplateContext): string | null | undefined {
  switch (path) {
    case 'year':
      return String(ctx.stats.year)
    case 'nextYear':
      return String(ctx.stats.year + 1)
    case 'name':
      return ctx.name
    case 'volumeComparison':
      return ctx.comparison?.text ?? null
    default:
      return undefined
  }
}

/** Picks one comparison whose count is between 2 and 500 and words it ("32 small cars"). */
export function pickComparison(
  comparisons: readonly ComparisonDef[],
  totalLiftedKg: number,
  rng: Rng,
): { text: string } | null {
  const eligible = comparisons.filter((c) => {
    const ratio = totalLiftedKg / c.kg
    return ratio >= 2 && ratio <= 500
  })
  const chosen = pickOne(eligible, rng)
  if (!chosen) return null
  const count = Math.round(totalLiftedKg / chosen.kg)
  return { text: `${groupThousands(count)} ${count === 1 ? chosen.one : chosen.many}` }
}
