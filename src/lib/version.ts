/** "MOVA 1.1.0" on production, "MOVA 1.1.0 · staging a1b2c3d" on previews, "MOVA 1.1.0 · dev" locally (spec 10 §8.2). */
export function versionLabel(): string {
  const base = `MOVA ${__APP_VERSION__}`
  if (__APP_ENV__ === 'production') return base
  if (__APP_ENV__ === 'preview') return `${base} · staging ${__APP_BUILD__}`
  return `${base} · dev`
}
