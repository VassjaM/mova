/**
 * Config validation (spec 09 §4.6). `parseConfig` is used at runtime: an invalid slide is dropped,
 * an invalid intro / outro is replaced by the built-in frame, so a broken JSON edit never crashes the story.
 * `lintConfig` runs the engine against the fixtures and returns warnings (preview only).
 */
import {
  CONDITION_OPS,
  LAYOUTS,
  RECAP_TILES,
  type Fixture,
  type Layout,
  type RecapTile,
  type SlideDef,
  type ThemeDef,
  type WrappedConfig,
} from './types.ts'
import { parseStats, STAT_REGISTRY } from './stats.ts'
import { DERIVED_VARIABLES, hasStrayBraces, tokensOf } from './template.ts'
import { buildStory, FALLBACK_INTRO, FALLBACK_OUTRO } from './story.ts'

export interface Issues {
  errors: string[]
  warnings: string[]
}

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const NUMERIC_FORMATS = ['int', 'kg', 'duration', 'totaltime', 'distanceTotal', 'distanceEntry']
/** Cannot stand in a text: a distance needs its metric, which only the big figure reads. */
const UNPRINTABLE = ['object', 'list', 'series', 'bool', 'metric', 'distanceTotal', 'distanceEntry']
const LISTS = ['topExercises', 'topMuscleGroups', 'topStrength', 'cardioActivities']
const SERIES = ['monthlyWorkouts', 'weekdayWorkouts', 'monthlyCardioMin']

/** Copy rules of spec 08 §4 applied to Wrapped (spec 09 §4.2). */
const BANNED = ['only', 'just', 'missed', 'behind', 'last', 'lazy', 'inactive', 'streak broken']

/** Length guidance after filling (spec 09 §4.2). */
const LIMITS = { title: 40, subtitle: 90, hero: 32, badge: 6, unit: 18 } as const

const DEFAULT_RULES = {
  minWorkouts: 3,
  demoPersona: 'regular',
  maxSlides: 10,
  minSlides: 5,
  recap: ['workouts', 'days', 'kg', 'records'] as RecapTile[],
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Errors of one template string (unknown path, plural on a non-int, stray braces). */
function checkTemplate(template: unknown, where: string): string[] {
  if (typeof template !== 'string') return [`${where}: not a string`]
  const errors: string[] = []
  if (hasStrayBraces(template)) errors.push(`${where}: malformed {{…}} in "${template}"`)
  for (const token of tokensOf(template)) {
    const derived = (DERIVED_VARIABLES as readonly string[]).includes(token.path)
    const def = STAT_REGISTRY[token.path]
    if (!derived && !def) {
      errors.push(`${where}: unknown stat path "${token.path}"`)
      continue
    }
    const plural = token.one !== undefined
    if (plural && (derived || def?.format !== 'int')) errors.push(`${where}: plural syntax needs an int path ("${token.path}")`)
    if (!plural && def && UNPRINTABLE.includes(def.format)) {
      errors.push(`${where}: "${token.path}" cannot be printed`)
    }
  }
  return errors
}

function checkConditions(conditions: unknown, where: string): string[] {
  if (conditions === undefined) return []
  if (!isRecord(conditions)) return [`${where}: conditions must be an object`]
  const errors: string[] = []
  for (const [path, ops] of Object.entries(conditions)) {
    if (!STAT_REGISTRY[path]) errors.push(`${where}: unknown stat path "${path}" in conditions`)
    if (!isRecord(ops)) {
      errors.push(`${where}: conditions of "${path}" must be an object`)
      continue
    }
    for (const [op, value] of Object.entries(ops)) {
      if (!(CONDITION_OPS as readonly string[]).includes(op)) errors.push(`${where}: unknown op "${op}"`)
      else if (op === 'exists' && typeof value !== 'boolean') errors.push(`${where}: exists needs true or false`)
      else if (op !== 'exists' && op !== 'eq' && typeof value !== 'number') errors.push(`${where}: ${op} needs a number`)
    }
  }
  return errors
}

/** Errors of one slide; an empty list means the slide is usable. */
function checkSlide(raw: unknown, index: number): string[] {
  if (!isRecord(raw)) return [`slides[${index}]: not an object`]
  const id = typeof raw.id === 'string' ? raw.id : `#${index}`
  const where = `slide "${id}"`
  const errors: string[] = []
  if (typeof raw.id !== 'string' || !KEBAB.test(raw.id)) errors.push(`${where}: id must be kebab-case`)
  if (!(LAYOUTS as readonly string[]).includes(raw.layout as string)) {
    errors.push(`${where}: unknown layout "${String(raw.layout)}"`)
    return errors
  }
  const layout = raw.layout as Layout
  if (raw.priority !== undefined && ![1, 2, 3].includes(raw.priority as number)) errors.push(`${where}: priority must be 1, 2 or 3`)
  if (raw.group !== undefined && typeof raw.group !== 'string') errors.push(`${where}: group must be a string`)
  errors.push(...checkConditions(raw.conditions, where))

  if (!Array.isArray(raw.variants) || raw.variants.length < 1 || raw.variants.length > 6) {
    errors.push(`${where}: needs 1 to 6 variants`)
  } else {
    raw.variants.forEach((variant, i) => {
      if (!isRecord(variant)) return errors.push(`${where}: variant ${i} is not an object`)
      errors.push(...checkTemplate(variant.title, `${where} variant ${i} title`))
      if (variant.subtitle !== undefined) errors.push(...checkTemplate(variant.subtitle, `${where} variant ${i} subtitle`))
    })
  }
  for (const key of ['unit', 'hero', 'badge', 'footnote'] as const) {
    if (raw[key] !== undefined) errors.push(...checkTemplate(raw[key], `${where} ${key}`))
  }

  const need = (key: string) => {
    if (raw[key] === undefined) errors.push(`${where}: ${layout} needs "${key}"`)
  }
  if (layout === 'big-number') {
    need('value')
    need('unit')
    const format = typeof raw.value === 'string' ? STAT_REGISTRY[raw.value]?.format : undefined
    if (raw.value !== undefined && (!format || !NUMERIC_FORMATS.includes(format))) errors.push(`${where}: value must be a numeric stat path`)
  }
  if (layout === 'ranking') {
    need('list')
    if (raw.list !== undefined && !LISTS.includes(raw.list as string)) errors.push(`${where}: list must be one of ${LISTS.join(', ')}`)
  }
  if (layout === 'chart') {
    need('series')
    if (raw.series !== undefined && !SERIES.includes(raw.series as string)) errors.push(`${where}: series must be one of ${SERIES.join(', ')}`)
    if (raw.highlight !== undefined) {
      const format = typeof raw.highlight === 'string' ? STAT_REGISTRY[raw.highlight]?.format : undefined
      if (format !== 'month' && format !== 'weekday') errors.push(`${where}: highlight must be a month or weekday stat path`)
    }
  }
  if (layout === 'quote') need('hero')
  if (layout === 'badge') {
    need('badge')
    need('unit')
  }
  return errors
}

export function parseConfig(raw: unknown): { config: WrappedConfig; errors: string[] } {
  const errors: string[] = []
  const root = isRecord(raw) ? raw : {}
  if (!isRecord(raw)) errors.push('slides.json: not an object')

  const rulesRaw = isRecord(root.rules) ? root.rules : {}
  const rules = { ...DEFAULT_RULES }
  if (typeof rulesRaw.minWorkouts === 'number' && rulesRaw.minWorkouts >= 1) rules.minWorkouts = rulesRaw.minWorkouts
  if (typeof rulesRaw.demoPersona === 'string') rules.demoPersona = rulesRaw.demoPersona
  if (typeof rulesRaw.minSlides === 'number') rules.minSlides = rulesRaw.minSlides
  if (typeof rulesRaw.maxSlides === 'number' && rulesRaw.maxSlides >= 3) rules.maxSlides = rulesRaw.maxSlides
  else errors.push('rules.maxSlides must be a number of at least 3')
  if (rulesRaw.recap !== undefined) {
    const recap = rulesRaw.recap
    if (Array.isArray(recap) && recap.every((id) => (RECAP_TILES as readonly unknown[]).includes(id))) rules.recap = recap as RecapTile[]
    else errors.push(`rules.recap must list tiles of ${RECAP_TILES.join(', ')}`)
  }

  const seen = new Set<string>()
  const valid: SlideDef[] = []
  const list = Array.isArray(root.slides) ? root.slides : []
  if (!Array.isArray(root.slides)) errors.push('slides must be an array')
  list.forEach((slide, index) => {
    const problems = checkSlide(slide, index)
    const id = isRecord(slide) && typeof slide.id === 'string' ? slide.id : null
    if (id && seen.has(id)) problems.push(`slide "${id}": duplicate id`)
    if (id) seen.add(id)
    if (problems.length > 0) {
      errors.push(...problems)
      console.warn('[wrapped] slide dropped:', problems.join('; '))
      return
    }
    valid.push(slide as SlideDef)
  })

  // Exactly one intro (first) and one outro (last); otherwise the built-in frame takes over
  const intros = valid.filter((s) => s.layout === 'intro')
  const outros = valid.filter((s) => s.layout === 'outro')
  const middle = valid.filter((s) => s.layout !== 'intro' && s.layout !== 'outro')
  if (intros.length !== 1 || valid[0] !== intros[0]) errors.push('exactly one intro is needed, as the first slide')
  if (outros.length !== 1 || valid[valid.length - 1] !== outros[0]) errors.push('exactly one outro is needed, as the last slide')
  const intro = intros.length === 1 && valid[0] === intros[0] ? intros[0] : FALLBACK_INTRO
  const outro = outros.length === 1 && valid[valid.length - 1] === outros[0] ? outros[0] : FALLBACK_OUTRO

  const comparisons = (Array.isArray(root.comparisons) ? root.comparisons : []).flatMap((c, i) => {
    if (isRecord(c) && typeof c.id === 'string' && typeof c.one === 'string' && typeof c.many === 'string' && typeof c.kg === 'number' && c.kg > 0) {
      return [{ id: c.id, kg: c.kg, one: c.one, many: c.many }]
    }
    errors.push(`comparisons[${i}]: needs id, one, many and kg > 0`)
    return []
  })

  const distances = Array.isArray(root.distanceComparisons) ? root.distanceComparisons : []
  const distanceComparisons = distances.flatMap((c, i) => {
    if (isRecord(c) && typeof c.id === 'string' && typeof c.one === 'string' && typeof c.many === 'string' && typeof c.m === 'number' && c.m > 0) {
      return [{ id: c.id, m: c.m, one: c.one, many: c.many }]
    }
    errors.push(`distanceComparisons[${i}]: needs id, one, many and m > 0`)
    return []
  })

  return { config: { rules, slides: [intro, ...middle, outro], comparisons, distanceComparisons }, errors }
}

export function parseThemes(raw: unknown): { themes: ThemeDef[]; errors: string[] } {
  const errors: string[] = []
  const themes: ThemeDef[] = []
  const ids = new Set<string>()
  if (!Array.isArray(raw)) return { themes, errors: ['themes.json: not an array'] }
  raw.forEach((t, i) => {
    const ok =
      isRecord(t) &&
      typeof t.id === 'string' &&
      KEBAB.test(t.id) &&
      !ids.has(t.id) &&
      ['rise', 'wipe', 'split'].includes(t.enter as string) &&
      ['start', 'center'].includes(t.align as string)
    if (!ok) return errors.push(`themes[${i}]: invalid theme`)
    ids.add(String(t.id))
    themes.push(t as unknown as ThemeDef)
  })
  return { themes, errors }
}

export function parseFixtures(raw: unknown): { fixtures: Fixture[]; errors: string[] } {
  const errors: string[] = []
  const fixtures: Fixture[] = []
  if (!Array.isArray(raw)) return { fixtures, errors: ['fixtures.json: not an array'] }
  raw.forEach((f, i) => {
    if (!isRecord(f) || typeof f.id !== 'string' || typeof f.name !== 'string' || typeof f.username !== 'string' || typeof f.userId !== 'string') {
      return errors.push(`fixtures[${i}]: needs id, name, username and userId`)
    }
    const stats = parseStats(f.stats)
    if (!stats) return errors.push(`fixture "${f.id}": stats fail parseStats`)
    fixtures.push({
      id: f.id,
      name: f.name,
      username: f.username,
      userId: f.userId,
      since: typeof f.since === 'number' ? f.since : undefined,
      stats,
    })
  })
  return { fixtures, errors }
}

const wordPattern = (word: string) => new RegExp(`\\b${word}\\b`, 'i')

/** Warnings: banned words, length guidance, thin personas, slides no persona ever shows (spec 09 §4.6). */
export function lintConfig(config: WrappedConfig, themes: readonly ThemeDef[], fixtures: readonly Fixture[]): string[] {
  const warnings: string[] = []

  // Banned words in the copy that speaks to the member (footnotes are factual labels like "Lifted weight only.")
  for (const slide of config.slides) {
    const texts = [...slide.variants.flatMap((v) => [v.title, v.subtitle ?? '']), slide.hero ?? '', slide.badge ?? '', slide.unit ?? '']
    for (const word of BANNED) {
      if (texts.some((t) => wordPattern(word).test(t))) warnings.push(`slide "${slide.id}": banned word "${word}"`)
    }
    // Every slide can become a share image, and images never carry a name (spec 09 W9)
    if ([...texts, slide.footnote ?? ''].some((t) => /\{\{\s*name\s*[|}]/.test(t))) {
      warnings.push(`slide "${slide.id}": {{name}} would appear in share images`)
    }
  }

  const shown = new Set<string>()
  const longest = new Map<string, string>()
  const note = (slideId: string, key: keyof typeof LIMITS, text: string | null) => {
    if (text && text.length > LIMITS[key] && !longest.has(`${slideId}:${key}`)) {
      longest.set(`${slideId}:${key}`, text)
      warnings.push(`slide "${slideId}": ${key} longer than ${LIMITS[key]} characters ("${text}")`)
    }
  }
  for (const fixture of fixtures) {
    for (const seedSuffix of ['a', 'b', 'c']) {
      const story = buildStory(config, themes, fixture.stats, `fixture:${fixture.id}:${seedSuffix}`, { name: fixture.name })
      for (const slide of story.slides) {
        shown.add(slide.id)
        note(slide.id, 'title', slide.title)
        note(slide.id, 'subtitle', slide.subtitle)
        note(slide.id, 'hero', slide.hero)
        note(slide.id, 'badge', slide.badge)
        note(slide.id, 'unit', slide.unit)
      }
      if (seedSuffix === 'a' && story.slides.length < config.rules.minSlides) {
        warnings.push(`persona "${fixture.id}": only ${story.slides.length} slides (target ${config.rules.minSlides})`)
      }
    }
  }
  for (const slide of config.slides) {
    if (!shown.has(slide.id)) warnings.push(`slide "${slide.id}": never shown for any persona`)
  }
  return warnings
}
