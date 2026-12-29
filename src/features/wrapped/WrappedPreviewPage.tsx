import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/Button'
import { SegmentedControl } from '../../components/SegmentedControl'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { useLayoutTier } from '../../lib/layout'
import { setTimeScale } from '../../lib/motion'
import { useToday } from '../workouts/useToday'
import { buildDemoStory } from './demo'
import { configWarnings, loadWrappedConfig } from './engine/config'
import { EDITION_YEARS, editionYearFor } from './engine/editions'
import { randomSeed } from './engine/rng'
import { buildAllSlides, buildStory } from './engine/story'
import type { Story } from './engine/types'
import { SettingsIcon } from './icons'
import { useSlideParam } from './useSlideParam'
import { WrappedPlayer } from './WrappedPlayer'
import { wrappedYearFor } from './window'

type Mode = 'story' | 'all' | 'demo'

const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'story', label: 'STORY' },
  { value: 'all', label: 'ALL SLIDES' },
  { value: 'demo', label: 'DEMO' },
]

const EDITIONS = EDITION_YEARS.map((edition) => ({ value: String(edition), label: String(edition) }))

/** `?year=2027` opens that year directly (spec 21 §2.2). */
function yearFromUrl(value: string | null): number | null {
  const year = Number(value)
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : null
}

const SPEEDS = [
  { value: '1', label: '1×' },
  { value: '0.25', label: '0.25×' },
] as const

/** Unlisted preview with fake data only (spec 09 §6.6). It works all year and never calls Supabase. */
export default function WrappedPreviewPage() {
  const navigate = useNavigate()
  const today = useToday()
  const tier = useLayoutTier()

  const [params] = useSearchParams()
  const [year, setYear] = useState(() => yearFromUrl(params.get('year')) ?? wrappedYearFor(today) ?? new Date().getFullYear())
  // The URL carries the year only when it came with one or somebody changed it: a reload keeps the edition
  const [yearInUrl, setYearInUrl] = useState(() => yearFromUrl(params.get('year')) !== null)
  const keep = useMemo(() => (yearInUrl ? { year: String(year) } : undefined), [yearInUrl, year])
  const slideParam = useSlideParam(keep)
  // The config files are static; each edition is validated once
  const { config, themes, fixtures, errors } = useMemo(() => loadWrappedConfig(year), [year])
  const warnings = useMemo(() => configWarnings(year), [year])

  const [personaId, setPersonaId] = useState('regular')
  // A persona the chosen edition does not know falls back to the first one it shares with all
  const persona = fixtures.find((f) => f.id === personaId) ?? fixtures.find((f) => f.id === 'regular') ?? fixtures[0]
  const [seed, setSeed] = useState(() => `fixture:${persona.id}:${year}`)
  const [themeId, setThemeId] = useState('auto')
  const [mode, setMode] = useState<Mode>('story')
  const [reduced, setReduced] = useState(false)
  const [speed, setSpeed] = useState('1')
  const [restart, setRestart] = useState(0)
  const [panel, setPanel] = useState(false)
  const [startIndex, setStartIndex] = useState(slideParam.initial)

  // Slow motion for frame-level review; always back to normal when leaving
  useEffect(() => {
    setTimeScale(Number(speed))
    return () => setTimeScale(1)
  }, [speed])

  // Any control change rebuilds the story and starts at slide 1
  const change = useCallback((apply: () => void) => {
    apply()
    setStartIndex(0)
    setRestart((n) => n + 1)
  }, [])

  // A new year: the default seed follows it, and so does the URL
  const changeYear = useCallback(
    (next: number) =>
      change(() => {
        setYear(next)
        setYearInUrl(true)
        setSeed((current) => (current === `fixture:${persona.id}:${year}` ? `fixture:${persona.id}:${next}` : current))
      }),
    [change, persona.id, year],
  )

  const story: Story = useMemo(() => {
    const stats = { ...persona.stats, year }
    const forceTheme = themeId === 'auto' ? null : themeId
    if (mode === 'demo') return buildDemoStory(persona.userId, year)
    if (mode === 'all') return buildAllSlides(config, themes, stats, seed, { forceTheme, name: persona.name })
    return buildStory(config, themes, stats, seed, { forceTheme, name: persona.name })
  }, [config, themes, persona, year, seed, themeId, mode])

  const close = useCallback(() => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate])

  // Esc closes the panel first. Capture phase plus preventDefault: on wide tiers the player's keys stay on
  // while the panel is open and must not read this Esc as "close Wrapped" too.
  useEffect(() => {
    if (!panel) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setPanel(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [panel])

  const personaOptions = fixtures.map((f) => ({ value: f.id, label: f.id.toUpperCase() }))
  const themeOptions = [{ value: 'auto', label: 'AUTO' }, ...themes.map((t) => ({ value: t.id, label: t.id.toUpperCase() }))]

  return (
    <>
      <WrappedPlayer
        key={restart}
        story={story}
        avatarName={persona.username}
        onClose={close}
        initialIndex={startIndex}
        onIndexChange={slideParam.write}
        reducedMotion={reduced ? true : undefined}
        // The panel is a side column on wide tiers, so the story keys stay on (focus inside the panel keeps its own keys)
        keyboard={!panel || tier !== 'compact'}
        panelOpen={panel}
        showMissing={mode === 'all'}
        sharePreview
        headerStart={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Preview controls"
            aria-expanded={panel}
            icon={<SettingsIcon />}
            onClick={() => setPanel((open) => !open)}
          />
        }
      />

      {panel ? (
        <aside
          aria-label="Preview controls"
          data-owns-keys
          className="fixed inset-x-0 bottom-0 z-[var(--z-toast)] flex max-h-[72dvh] flex-col gap-5 overflow-y-auto rounded-t-xl bg-surface-1 p-5 pb-safe medium:inset-y-0 medium:left-auto medium:right-0 medium:max-h-none medium:w-[var(--aside-w)] medium:rounded-none"
        >
          <div className="flex items-center justify-between">
            <h2 className="type-display-s text-text-hi">PREVIEW</h2>
            <Button variant="secondary" size="s" onClick={() => setPanel(false)}>
              CLOSE
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <p className="type-label text-text-mid">EDITION</p>
            <SegmentedControl
              label="Edition"
              value={String(editionYearFor(year))}
              options={EDITIONS}
              onChange={(edition) => changeYear(Number(edition))}
            />
          </div>

          <div className="flex flex-col gap-2">
            <p className="type-label text-text-mid">PERSONA</p>
            <SegmentedControl
              label="Persona"
              value={persona.id}
              options={personaOptions}
              onChange={(id) =>
                change(() => {
                  setPersonaId(id)
                  setSeed(`fixture:${id}:${year}`)
                })
              }
            />
          </div>

          <div className="flex flex-col gap-3">
            <TextField
              label="Seed"
              value={seed}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              onChange={(e) => change(() => setSeed(e.target.value))}
            />
            <div>
              <Button variant="secondary" size="s" onClick={() => change(() => setSeed(randomSeed()))}>
                NEW SEED
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="type-label text-text-mid">THEME</p>
            <SegmentedControl label="Theme" value={themeId} options={themeOptions} onChange={(id) => change(() => setThemeId(id))} />
          </div>

          <div className="flex flex-col gap-2">
            <p className="type-label text-text-mid">MODE</p>
            <SegmentedControl label="Mode" value={mode} options={MODES} onChange={(m) => change(() => setMode(m))} />
          </div>

          <TextField
            label="Year"
            inputMode="numeric"
            value={String(year)}
            hint="Shown on every slide and share image."
            onChange={(e) => {
              const next = Number(e.target.value)
              if (Number.isInteger(next) && next >= 2000 && next <= 2100) changeYear(next)
            }}
          />

          <Switch checked={reduced} onChange={setReduced} label="Reduced motion (preview)" />

          <div className="flex flex-col gap-2">
            <p className="type-label text-text-mid">SPEED</p>
            <SegmentedControl label="Speed" value={speed} options={SPEEDS} onChange={setSpeed} />
          </div>

          <div>
            <Button variant="secondary" size="s" onClick={() => change(() => {})}>
              RESTART
            </Button>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">SELECTION REPORT</h3>
            <ul className="flex flex-col gap-1">
              {story.report.map((row) => (
                <li key={row.id} className={`type-body-s ${row.status === 'shown' ? 'text-text-hi' : 'text-text-low'}`}>
                  {row.id} · {row.layout} ·{' '}
                  {row.status === 'shown'
                    ? `shown${row.variantIndex === undefined ? '' : ` (variant ${row.variantIndex + 1})`}`
                    : `dropped · ${row.reason}`}
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="type-label text-text-mid">VALIDATOR</h3>
            {errors.length === 0 && warnings.length === 0 ? (
              <p className="type-body-s text-text-mid">No issues</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {errors.map((text) => (
                  <li key={text} className="type-body-s text-danger">
                    {text}
                  </li>
                ))}
                {warnings.map((text) => (
                  <li key={text} className="type-body-s text-text-mid">
                    {text}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      ) : null}
    </>
  )
}
