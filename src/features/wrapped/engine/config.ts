/**
 * The shipped Wrapped config (spec 09 §4), one complete set per edition (spec 21 §2.1). The JSON
 * files are imported as `unknown` and only used after validation, so a broken edit can never crash
 * the story.
 */
import slides2027Json from '../../../../wrapped/editions/2027/slides.json'
import themes2027Json from '../../../../wrapped/editions/2027/themes.json'
import fixturesJson from '../../../../wrapped/fixtures.json'
import slidesJson from '../../../../wrapped/slides.json'
import themesJson from '../../../../wrapped/themes.json'
import { editionYearFor, type EditionYear } from './editions'
import type { Fixture, ThemeDef, WrappedConfig } from './types'
import { lintConfig, parseConfig, parseFixtures, parseThemes } from './validate'

export interface LoadedConfig {
  config: WrappedConfig
  themes: ThemeDef[]
  /** The preview personas this edition knows. */
  fixtures: Fixture[]
  errors: string[]
}

// Complete files per edition, never patches: a change for a newer one cannot leak into an older one
const FILES: Record<EditionYear, { slides: unknown; themes: unknown }> = {
  2026: { slides: slidesJson, themes: themesJson },
  2027: { slides: slides2027Json, themes: themes2027Json },
}

const loaded = new Map<EditionYear, LoadedConfig>()

/** The config of the edition that plays for the reviewed `year`. */
export function loadWrappedConfig(year: number): LoadedConfig {
  const edition = editionYearFor(year)
  const cached = loaded.get(edition)
  if (cached) return cached
  const parsedConfig = parseConfig(FILES[edition].slides)
  const parsedThemes = parseThemes(FILES[edition].themes)
  const parsedFixtures = parseFixtures(fixturesJson as unknown)
  const result = {
    config: parsedConfig.config,
    themes: parsedThemes.themes,
    fixtures: parsedFixtures.fixtures.filter((f) => (f.since ?? 0) <= edition),
    errors: [...parsedConfig.errors, ...parsedThemes.errors, ...parsedFixtures.errors],
  }
  loaded.set(edition, result)
  return result
}

const warnings = new Map<EditionYear, string[]>()

/** Validator warnings (runs the engine over all personas; the preview calls it once per edition). */
export function configWarnings(year: number): string[] {
  const edition = editionYearFor(year)
  const cached = warnings.get(edition)
  if (cached) return cached
  const { config, themes, fixtures } = loadWrappedConfig(year)
  const result = lintConfig(config, themes, fixtures)
  warnings.set(edition, result)
  return result
}
