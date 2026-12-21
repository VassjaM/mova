/**
 * The shipped Wrapped config (spec 09 §4). The JSON files are imported as `unknown` and only used
 * after validation, so a broken edit can never crash the story.
 */
import fixturesJson from '../../../../wrapped/fixtures.json'
import slidesJson from '../../../../wrapped/slides.json'
import themesJson from '../../../../wrapped/themes.json'
import type { Fixture, ThemeDef, WrappedConfig } from './types'
import { lintConfig, parseConfig, parseFixtures, parseThemes } from './validate'

export interface LoadedConfig {
  config: WrappedConfig
  themes: ThemeDef[]
  fixtures: Fixture[]
  errors: string[]
}

let loaded: LoadedConfig | null = null

export function loadWrappedConfig(): LoadedConfig {
  if (loaded) return loaded
  const parsedConfig = parseConfig(slidesJson as unknown)
  const parsedThemes = parseThemes(themesJson as unknown)
  const parsedFixtures = parseFixtures(fixturesJson as unknown)
  loaded = {
    config: parsedConfig.config,
    themes: parsedThemes.themes,
    fixtures: parsedFixtures.fixtures,
    errors: [...parsedConfig.errors, ...parsedThemes.errors, ...parsedFixtures.errors],
  }
  return loaded
}

let warnings: string[] | null = null

/** Validator warnings (runs the engine over all personas; the preview calls it once). */
export function configWarnings(): string[] {
  if (!warnings) {
    const { config, themes, fixtures } = loadWrappedConfig()
    warnings = lintConfig(config, themes, fixtures)
  }
  return warnings
}
