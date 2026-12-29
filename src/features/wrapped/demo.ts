/** The demo Wrapped for members below the minimum (spec 09 §6.8): sample data, clearly marked. */
import { loadWrappedConfig } from './engine/config'
import { buildStory } from './engine/story'
import type { Story } from './engine/types'

/**
 * The edition's `demoPersona` fixture with the reviewed year and no crew (fake crew numbers would read like
 * the real crew). The seed is stable per person, like the real one. No name appears in the copy.
 */
export function buildDemoStory(userId: string, year: number): Story {
  const { config, themes, fixtures } = loadWrappedConfig(year)
  const persona = fixtures.find((f) => f.id === config.rules.demoPersona) ?? fixtures[0]
  return buildStory(config, themes, { ...persona.stats, year, crew: null }, `demo:${userId}:${year}`, {
    name: null,
    demo: true,
    introSubtitle: `A demo with sample data. Your own Wrapped builds itself from ${config.rules.minWorkouts} workouts.`,
    outroSubtitle: 'Your own Wrapped is waiting for your next workouts.',
  })
}
