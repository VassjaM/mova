import { useEffect, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { setTimeScale } from '../../lib/motion'
import { contrast, hexToRgb, hue, hueDistance, luminance, resolveToken, toHex } from './color'
import { SECTIONS } from './sections'

const root = document.documentElement

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Gold tuning limits from spec 01 §3.2.3, checked against the live tokens. */
function goldChecks(accent: ReturnType<typeof resolveToken>) {
  const surface3 = resolveToken('--surface-3')
  const ink = resolveToken('--accent-ink')
  const danger = resolveToken('--danger')
  const h = hue(accent)
  return {
    onBg: contrast(accent, resolveToken('--bg')),
    onSurface3: contrast(accent, surface3),
    inkOnGold: contrast(ink, accent),
    hue: h,
    dangerDistance: hueDistance(h, hue(danger)),
    luminance: luminance(accent),
    rules: [
      ['Hue 38-55°', h >= 38 && h <= 55],
      ['≥ 7:1 on surface-3', contrast(accent, surface3) >= 7],
      ['Ink on gold ≥ 7:1', contrast(ink, accent) >= 7],
      ['≥ 45° from danger', hueDistance(h, hue(danger)) >= 45],
      ['Luminance ≥ 0.5', luminance(accent) >= 0.5],
    ] as const,
  }
}

interface DevToolbarProps {
  /** Called after every change so swatches and contrast tables re-read the tokens. */
  onTokensChange: () => void
}

export function DevToolbar({ onTokensChange }: DevToolbarProps) {
  const reduced = useReducedMotion()
  const moreContrast = useMediaQuery('(prefers-contrast: more)')

  const [palette, setPalette] = useState('f')
  const [accentInput, setAccentInput] = useState(() => toHex(resolveToken('--accent')))
  const [grainOn, setGrainOn] = useState(true)
  const [grainOpacity, setGrainOpacity] = useState(0.08)
  const [slowMo, setSlowMo] = useState(false)

  // Leaving /dev/ui must not leave overrides behind for the rest of the app
  useEffect(
    () => () => {
      root.removeAttribute('data-palette')
      root.removeAttribute('data-grain')
      root.removeAttribute('data-grain-freq')
      root.style.removeProperty('--accent')
      root.style.removeProperty('--grain-opacity')
      setTimeScale(1)
    },
    [],
  )

  const changePalette = (next: string) => {
    setPalette(next)
    // F is the default (no attribute); D and E swap primary, accent and neutrals
    if (next === 'f') root.removeAttribute('data-palette')
    else root.dataset.palette = next
    root.style.removeProperty('--accent')
    setAccentInput(toHex(resolveToken('--accent')))
    onTokensChange()
  }

  const changeAccent = (value: string) => {
    setAccentInput(value)
    if (!hexToRgb(value)) return
    root.style.setProperty('--accent', value.startsWith('#') ? value : `#${value}`)
    onTokensChange()
  }

  const accentRgb = hexToRgb(accentInput)
  // Tokens are read live, so every palette or accent edit re-renders with fresh values
  const gold = accentRgb ? goldChecks(accentRgb) : null

  return (
    <header className="sticky top-0 border-b border-line bg-bg" style={{ zIndex: 'var(--z-sticky)' }}>
      <div className="pt-safe px-safe">
        {/* Section index: horizontal scroll, always visible */}
        <nav aria-label="Sections" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="type-label flex h-12 shrink-0 items-center rounded-s px-3 text-text-mid underline-offset-4 hover:text-text-hi"
            >
              {label}
            </a>
          ))}
        </nav>
        <details className="pb-2">
          <summary className="type-label flex h-12 cursor-pointer items-center text-text-hi">
            Dev toolbar (not saved)
          </summary>
          <div className="flex flex-col gap-4 pb-3 pt-1">
            <div className="type-body-s text-text-mid">
              Reduced motion: <b className="text-text-hi">{reduced ? 'on' : 'off'}</b> · Increase contrast:{' '}
              <b className="text-text-hi">{moreContrast ? 'on' : 'off'}</b>
            </div>

            <label className="flex items-center justify-between gap-3">
              <span className="type-label text-text-mid">Palette</span>
              <select
                value={palette}
                onChange={(event) => changePalette(event.target.value)}
                className="type-body-l h-12 rounded-s bg-surface-2 px-3 text-text-hi"
              >
                <option value="f">F Chalk + Medal gold (default)</option>
                <option value="d">D Citron + Iris (check only)</option>
                <option value="e">E Ultraviolet + Mint (check only)</option>
              </select>
            </label>

            <div className="flex flex-col gap-2">
              <label className="flex items-center justify-between gap-3">
                <span className="type-label text-text-mid">Gold (--accent)</span>
                <input
                  value={accentInput}
                  onChange={(event) => changeAccent(event.target.value)}
                  spellCheck={false}
                  autoCapitalize="characters"
                  className="type-body-l h-12 w-36 rounded-s bg-surface-2 px-3 text-text-hi"
                />
              </label>
              {gold ? (
                <div className="type-body-s text-text-mid">
                  <div className="tabular">
                    On bg {gold.onBg.toFixed(2)} · on surface-3 {gold.onSurface3.toFixed(2)} · ink on gold{' '}
                    {gold.inkOnGold.toFixed(2)} · hue {gold.hue.toFixed(0)}° · from danger{' '}
                    {gold.dangerDistance.toFixed(0)}° · lum {gold.luminance.toFixed(2)}
                  </div>
                  <ul className="mt-1 flex flex-wrap gap-x-4">
                    {gold.rules.map(([name, pass]) => (
                      <li key={name} className={pass ? 'text-text-hi' : 'text-danger'}>
                        {pass ? 'Pass' : 'Fail'} · {name}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="type-body-s text-danger">Enter a hex like #FFC93C</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="type-label flex h-12 items-center gap-3 text-text-mid">
                <input
                  type="checkbox"
                  checked={grainOn}
                  onChange={(event) => {
                    setGrainOn(event.target.checked)
                    if (event.target.checked) root.removeAttribute('data-grain')
                    else root.dataset.grain = 'off'
                  }}
                  className="size-6"
                />
                Grain
              </label>
              <label className="flex items-center gap-3">
                <span className="type-label tabular w-10 text-text-mid">{grainOpacity.toFixed(2)}</span>
                <input
                  type="range"
                  min={0}
                  max={0.15}
                  step={0.01}
                  value={grainOpacity}
                  aria-label="Grain opacity"
                  onChange={(event) => {
                    const next = Number(event.target.value)
                    setGrainOpacity(next)
                    root.style.setProperty('--grain-opacity', String(next))
                  }}
                  className="h-12 w-40"
                />
              </label>
            </div>

            <label className="flex items-center justify-between gap-3">
              <span className="type-label text-text-mid">Grain baseFrequency</span>
              <select
                defaultValue="0.8"
                onChange={(event) => {
                  if (event.target.value === '0.8') root.removeAttribute('data-grain-freq')
                  else root.dataset.grainFreq = event.target.value
                }}
                className="type-body-l h-12 rounded-s bg-surface-2 px-3 text-text-hi"
              >
                <option value="0.6">0.6</option>
                <option value="0.8">0.8</option>
                <option value="1">1.0</option>
              </select>
            </label>

            <label className="type-label flex h-12 items-center gap-3 text-text-mid">
              <input
                type="checkbox"
                checked={slowMo}
                onChange={(event) => {
                  setSlowMo(event.target.checked)
                  setTimeScale(event.target.checked ? 0.25 : 1)
                }}
                className="size-6"
              />
              Slow-mo 0.25× (GSAP only)
            </label>
          </div>
        </details>
      </div>
    </header>
  )
}
