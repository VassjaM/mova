/** Story selection (spec 09 §5.2, §5.3): conditions, variants, groups, max cut, theme. Pure, never throws on content. */
import { describeDistance, describeTime, formatTotalTime, totalTimeParts } from '../../cardio/format.ts'
import type { CardioMetric } from '../../exercises/types.ts'
import { failedCondition } from './conditions.ts'
import { formatValue, groupThousands, MONTH_NAMES, plural, WEEKDAY_NAMES } from './format.ts'
import { pickOne, scopedRng, shuffled } from './rng.ts'
import { getStat, STAT_REGISTRY, withoutBadOptional, type StatFormat, type WrappedStats } from './stats.ts'
import { fillTemplate, pickComparison, pickDistanceComparison, type Filled, type TemplateContext } from './template.ts'
import type {
  Chart,
  RankRow,
  RecapTile,
  ReportRow,
  ResolvedSlide,
  SlideDef,
  Story,
  ThemeDef,
  Tile,
  WrappedConfig,
} from './types.ts'

export interface BuildOptions {
  /** Preview: force one theme instead of the seeded pick. */
  forceTheme?: string | null
  /** Display name for `{{name}}`; the demo passes null. */
  name?: string | null
  /** Demo: replaces the intro / outro subtitle (spec 09 §6.8). */
  introSubtitle?: string
  outroSubtitle?: string
  demo?: boolean
}

const FALLBACK_THEME: ThemeDef = { id: 'rise-center', enter: 'rise', align: 'center' }
const DEFAULT_PRIORITY = 2

const priorityOf = (slide: SlideDef): number => slide.priority ?? DEFAULT_PRIORITY

/** Ends a sentence with a full stop unless it already has punctuation. */
const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`)

interface Resolved {
  slide: ResolvedSlide
  variantIndex: number
}

type Mode = 'strict' | 'lenient'

/** Times are spoken in whole minutes, like they are shown. */
const spokenTime = (sec: number): string => describeTime(Math.round(sec / 60) * 60)

/** The big figure of a stat, or null when it cannot be printed. */
function valueOf(path: string, stats: WrappedStats): ResolvedSlide['value'] {
  const raw = getStat(stats, path)
  const format: StatFormat | undefined = STAT_REGISTRY[path]?.format
  if (typeof raw !== 'number' || !format) return null
  // A distance is printed after the metric of the object it belongs to
  const distance = format === 'distanceTotal' || format === 'distanceEntry'
  const metric = distance ? ((getStat(stats, `${path.split('.')[0]}.metric`) ?? undefined) as CardioMetric | undefined) : undefined
  const text = formatValue(format, raw, metric)
  if (text === null) return null
  const spoken = format === 'totaltime' ? `${spokenTime(raw)} of cardio` : metric ? describeDistance(raw, metric) : undefined
  return { raw, text, format, metric, spoken }
}

/**
 * Fills one slide. Strict: the first variant whose texts all fill wins, otherwise null with the
 * missing path as reason. Lenient (preview ALL SLIDES): never fails, raw templates stay visible.
 */
function resolveSlide(
  def: SlideDef,
  ctx: TemplateContext,
  seed: string,
  mode: Mode,
  tiles: Tile[],
): Resolved | { missing: string } {
  const missing: string[] = []
  const fill = (template: string | undefined): string | null | { fail: string } => {
    if (template === undefined) return null
    const result: Filled = fillTemplate(template, ctx)
    if (result.ok) return result.text
    missing.push(result.missing)
    return mode === 'lenient' ? template : { fail: result.missing }
  }
  const failed = (value: ReturnType<typeof fill>): value is { fail: string } => typeof value === 'object' && value !== null

  // Slide-level texts are shared by every variant, so one failure drops the slide
  const unit = fill(def.unit)
  const hero = fill(def.hero)
  const badge = fill(def.badge)
  const footnote = fill(def.footnote)
  for (const text of [unit, hero, badge, footnote]) if (failed(text)) return { missing: text.fail }
  // Narrowed by the loop above (TypeScript cannot see it)
  const unitText = unit as string | null
  const heroText = hero as string | null
  const badgeText = badge as string | null
  const footnoteText = footnote as string | null

  // Data of the layout
  let value: ResolvedSlide['value'] = null
  if (def.value) {
    value = valueOf(def.value, ctx.stats)
    if (!value) {
      if (mode === 'strict') return { missing: def.value }
      missing.push(def.value)
    }
  }
  let rows: RankRow[] | null = null
  if (def.list) {
    rows = rowsOf(def.list, ctx.stats)
    if (rows.length === 0) {
      if (mode === 'strict') return { missing: def.list }
      missing.push(def.list)
    }
  }
  const chart = def.series ? chartOf(def, ctx.stats) : null
  if (def.series && !chart) {
    if (mode === 'strict') return { missing: def.series }
    missing.push(def.series)
  }

  // Variant: seeded order, first one whose title and subtitle fill
  const order = shuffled(
    def.variants.map((_v, index) => index),
    scopedRng(seed, `variant:${def.id}`),
  )
  let picked: { index: number; title: string; subtitle: string | null } | null = null
  let firstFailure = ''
  for (const index of order) {
    const variant = def.variants[index]
    const before = missing.length
    const title = fill(variant.title)
    const subtitle = fill(variant.subtitle)
    const bad = [title, subtitle].find(failed)
    if (bad) {
      firstFailure ||= (bad as { fail: string }).fail
      missing.length = before
      continue
    }
    picked = { index, title: title as string, subtitle: subtitle as string | null }
    break
  }
  if (!picked) {
    if (mode === 'strict') return { missing: firstFailure }
    // Lenient: show the first variant raw
    const variant = def.variants[0]
    missing.push(firstFailure)
    picked = { index: 0, title: variant.title, subtitle: variant.subtitle ?? null }
  }

  const announcementParts: string[] = []
  if (value) announcementParts.push(sentence(value.spoken ?? `${value.text} ${(unitText ?? '').toLowerCase()}`.trim()))
  if (heroText) announcementParts.push(sentence(heroText))
  announcementParts.push(sentence(picked.title))
  if (picked.subtitle) announcementParts.push(sentence(picked.subtitle))
  if (rows) announcementParts.push(rows.map((row, i) => `${i + 1}. ${row.name}, ${row.spoken ?? row.valueText}.`).join(' '))
  if (chart) announcementParts.push(chart.summary)

  return {
    variantIndex: picked.index,
    slide: {
      id: def.id,
      layout: def.layout,
      gold: def.gold === true,
      variantIndex: picked.index,
      title: picked.title,
      subtitle: picked.subtitle,
      footnote: footnoteText,
      unit: unitText,
      value,
      hero: heroText,
      badge: badgeText,
      rows,
      chart,
      tiles: def.layout === 'outro' ? tiles : null,
      announcement: announcementParts.join(' '),
      missing,
    },
  }
}

function rowsOf(path: string, stats: WrappedStats): RankRow[] {
  if (path === 'topExercises' || path === 'topStrength') {
    const list = (path === 'topStrength' ? stats.topStrength : stats.topExercises) ?? []
    const top = list[0]?.sessions ?? 1
    return list.map((e) => ({
      name: e.name,
      valueText: plural(e.sessions, 'session', 'sessions'),
      ratio: e.sessions / top,
    }))
  }
  if (path === 'topMuscleGroups') {
    const top = stats.topMuscleGroups[0]?.sets ?? 1
    return stats.topMuscleGroups.map((g) => ({
      name: g.label,
      valueText: plural(g.sets, 'set', 'sets'),
      ratio: g.sets / top,
    }))
  }
  if (path === 'cardioActivities') {
    const list = stats.cardioActivities ?? []
    const top = list[0]?.durationSec || 1
    return list.map((a) => ({
      name: a.name,
      valueText: formatTotalTime(a.durationSec),
      spoken: spokenTime(a.durationSec),
      ratio: a.durationSec / top,
    }))
  }
  return []
}

function chartOf(def: SlideDef, stats: WrappedStats): Chart | null {
  const highlightRaw = def.highlight ? getStat(stats, def.highlight) : null
  const highlight = typeof highlightRaw === 'number' ? highlightRaw - 1 : null
  if (def.series === 'monthlyWorkouts') {
    const strongest = highlight === null ? '' : ` ${MONTH_NAMES[highlight]} was the strongest.`
    return {
      kind: 'months',
      values: stats.monthlyWorkouts,
      labels: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
      highlight,
      summary: `Workouts per month: ${stats.monthlyWorkouts.map((n, i) => `${MONTH_NAMES[i]} ${n}`).join(', ')}.${strongest}`,
    }
  }
  if (def.series === 'monthlyCardioMin') {
    const values = stats.monthlyCardioMin
    if (!values?.some((n) => n > 0)) return null
    const strongest = highlight === null ? '' : ` ${MONTH_NAMES[highlight]} was the strongest.`
    return {
      kind: 'months',
      values,
      labels: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
      highlight,
      summary: `Minutes of cardio per month: ${values.map((n, i) => `${MONTH_NAMES[i]} ${n}`).join(', ')}.${strongest}`,
    }
  }
  if (def.series === 'weekdayWorkouts') {
    const strongest = highlight === null ? '' : ` ${WEEKDAY_NAMES[highlight]} was the strongest.`
    return {
      kind: 'weekdays',
      values: stats.weekdayWorkouts,
      labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      highlight,
      summary: `Workouts per weekday: ${stats.weekdayWorkouts.map((n, i) => `${WEEKDAY_NAMES[i]} ${n}`).join(', ')}.${strongest}`,
    }
  }
  return null
}

const plainTile = (label: string, raw: number): Tile => ({ label, raw, text: groupThousands(raw) })

const TILES: Record<RecapTile, (stats: WrappedStats) => Tile> = {
  workouts: (stats) => plainTile('WORKOUTS', stats.totalWorkouts),
  days: (stats) => plainTile('DAYS', stats.trainingDays),
  kg: (stats) => plainTile('KG LIFTED', stats.totalLiftedKg),
  records: (stats) => plainTile('RECORDS', stats.recordsCount),
  cardio: (stats) => {
    // Under half a minute counts as none
    const raw = Math.round((stats.totalCardioSec ?? 0) / 60) * 60
    return { label: 'CARDIO', raw, text: formatTotalTime(raw), format: 'totaltime', suffix: totalTimeParts(raw).unit, spoken: spokenTime(raw) }
  },
}

/** Outro recap: up to four tiles in the edition's order, a tile at 0 is left out (spec 09 §6.2, 21 §4.1). */
function recapTiles(order: readonly RecapTile[], stats: WrappedStats): Tile[] {
  return order
    .map((id) => TILES[id](stats))
    .filter((tile) => tile.raw > 0)
    .slice(0, 4)
}

function contextFor(config: WrappedConfig, stats: WrappedStats, seed: string, name: string | null): TemplateContext {
  return {
    stats,
    name,
    comparison: pickComparison(config.comparisons, stats.totalLiftedKg, scopedRng(seed, 'comparison')),
    distanceComparison: pickDistanceComparison(
      config.distanceComparisons,
      stats.topCardioDistance?.distanceM ?? 0,
      scopedRng(seed, 'distance'),
    ),
  }
}

/** Built-in frames for a config whose intro or outro is invalid (spec 09 §4.6). */
export const FALLBACK_INTRO: SlideDef = { id: 'intro', layout: 'intro', variants: [{ title: 'Your {{year}}' }] }
export const FALLBACK_OUTRO: SlideDef = { id: 'outro', layout: 'outro', variants: [{ title: 'Done.' }] }

/** Resolves intro or outro; one that cannot fill (a config error the validator reports) uses the built-in frame. */
function resolveFrame(
  def: SlideDef,
  fallback: SlideDef,
  ctx: TemplateContext,
  seed: string,
  tiles: Tile[],
  subtitle?: string,
): ResolvedSlide {
  const result = resolveSlide(def, ctx, seed, 'strict', tiles)
  const slide = 'slide' in result ? result.slide : (resolveSlide(fallback, ctx, seed, 'strict', tiles) as Resolved).slide
  return subtitle === undefined ? slide : { ...slide, subtitle, announcement: `${sentence(slide.title)} ${sentence(subtitle)}` }
}

export function buildStory(
  config: WrappedConfig,
  themes: readonly ThemeDef[],
  rawStats: WrappedStats,
  seed: string,
  options: BuildOptions = {},
): Story {
  // Cached stats are not parsed again, so the newer keys are checked here too
  const stats = withoutBadOptional(rawStats)
  const ctx = contextFor(config, stats, seed, options.name ?? null)
  const tiles = recapTiles(config.rules.recap, stats)
  const intro = config.slides.find((s) => s.layout === 'intro')
  const outro = config.slides.find((s) => s.layout === 'outro')
  const candidates = config.slides.filter((s) => s.layout !== 'intro' && s.layout !== 'outro')

  const reasons = new Map<string, string>()
  const alive = new Map<string, Resolved>()

  // Conditions, then the variant (which also checks that every needed value exists)
  for (const def of candidates) {
    const failed = failedCondition(def.conditions, stats)
    if (failed) {
      reasons.set(def.id, `condition: ${failed}`)
      continue
    }
    const result = resolveSlide(def, ctx, seed, 'strict', tiles)
    if ('missing' in result) reasons.set(def.id, `missing: ${result.missing}`)
    else alive.set(def.id, result)
  }

  // Groups: one slide per group, highest priority first, ties by the seeded pick
  const groups = new Map<string, SlideDef[]>()
  for (const def of candidates) {
    if (def.group && alive.has(def.id)) groups.set(def.group, [...(groups.get(def.group) ?? []), def])
  }
  for (const [name, members] of groups) {
    if (members.length < 2) continue
    const best = Math.max(...members.map(priorityOf))
    const top = members.filter((m) => priorityOf(m) === best)
    const winner = pickOne(top, scopedRng(seed, `group:${name}`)) ?? top[0]
    for (const member of members) {
      if (member === winner) continue
      alive.delete(member.id)
      reasons.set(member.id, `group ${name}: lost to ${winner.id}`)
    }
  }

  // Max cut: lowest priority goes first, ties by the seeded pick
  const cutRng = scopedRng(seed, 'cut')
  const limit = Math.max(config.rules.maxSlides - 2, 0)
  while (alive.size > limit) {
    const left = candidates.filter((d) => alive.has(d.id))
    const lowest = Math.min(...left.map(priorityOf))
    const victim = pickOne(left.filter((d) => priorityOf(d) === lowest), cutRng) ?? left[0]
    alive.delete(victim.id)
    reasons.set(victim.id, 'over max')
  }

  const slides: ResolvedSlide[] = []
  const report: ReportRow[] = []
  if (intro) {
    const slide = resolveFrame(intro, FALLBACK_INTRO, ctx, seed, tiles, options.introSubtitle)
    slides.push(slide)
    report.push({ id: intro.id, layout: intro.layout, status: 'shown', variantIndex: slide.variantIndex })
  }
  for (const def of candidates) {
    const hit = alive.get(def.id)
    if (hit) {
      slides.push(hit.slide)
      report.push({ id: def.id, layout: def.layout, status: 'shown', variantIndex: hit.variantIndex })
    } else {
      report.push({ id: def.id, layout: def.layout, status: 'dropped', reason: reasons.get(def.id) ?? 'dropped' })
    }
  }
  if (outro) {
    const slide = resolveFrame(outro, FALLBACK_OUTRO, ctx, seed, tiles, options.outroSubtitle)
    slides.push(slide)
    report.push({ id: outro.id, layout: outro.layout, status: 'shown', variantIndex: slide.variantIndex })
  }

  const forced = options.forceTheme ? themes.find((t) => t.id === options.forceTheme) : undefined
  const theme = forced ?? pickOne(themes, scopedRng(seed, 'theme')) ?? FALLBACK_THEME
  return { year: stats.year, seed, theme, slides, report, demo: options.demo === true }
}

/**
 * Preview ALL SLIDES (spec 09 §5.3): every slide in file order with the first fillable variant,
 * ignoring conditions, groups and the max cut. A slide with missing values keeps its raw templates.
 */
export function buildAllSlides(
  config: WrappedConfig,
  themes: readonly ThemeDef[],
  rawStats: WrappedStats,
  seed: string,
  options: BuildOptions = {},
): Story {
  // Cached stats are not parsed again, so the newer keys are checked here too
  const stats = withoutBadOptional(rawStats)
  const ctx = contextFor(config, stats, seed, options.name ?? null)
  const tiles = recapTiles(config.rules.recap, stats)
  const slides: ResolvedSlide[] = []
  const report: ReportRow[] = []
  for (const def of config.slides) {
    const result = resolveSlide(def, ctx, seed, 'lenient', tiles)
    if ('slide' in result) {
      slides.push(result.slide)
      report.push({ id: def.id, layout: def.layout, status: 'shown', variantIndex: result.variantIndex })
    }
  }
  const forced = options.forceTheme ? themes.find((t) => t.id === options.forceTheme) : undefined
  const theme = forced ?? pickOne(themes, scopedRng(seed, 'theme')) ?? FALLBACK_THEME
  return { year: stats.year, seed, theme, slides, report, demo: false }
}
