import { useState } from 'react'
import { Button } from '../../components/Button'
import { ProgressRing } from '../../components/ProgressRing'
import { contrast, resolveToken, toHex } from './color'
import { Caption, Note, Section } from './Section'

const SWATCHES = [
  '--bg',
  '--surface-1',
  '--surface-2',
  '--surface-3',
  '--text-hi',
  '--text-mid',
  '--text-low',
  '--primary',
  '--primary-text',
  '--primary-ink',
  '--primary-hover',
  '--primary-press',
  '--accent',
  '--accent-ink',
  '--accent-20',
  '--danger',
  '--danger-bg',
] as const

const RAMP = [10, 20, 30, 40, 50, 60, 70, 75, 80, 90, 100] as const

/** Foreground / background pairs from spec 01 §3.4, with the ratio they need. */
const PAIRS: [string, string, number][] = [
  ...(['--text-hi', '--text-mid', '--text-low', '--accent', '--danger'] as const).flatMap((fg) =>
    (['--bg', '--surface-1', '--surface-2', '--surface-3'] as const).map(
      (bg) => [fg, bg, 4.5] as [string, string, number],
    ),
  ),
  ['--primary-ink', '--primary', 4.5],
  ['--primary-ink', '--primary-hover', 4.5],
  ['--primary-ink', '--primary-press', 4.5],
  ['--accent-ink', '--accent', 4.5],
  ['--accent', '--accent-20', 4.5],
  ['--danger', '--danger-bg', 4.5],
  ['--focus', '--bg', 3],
  ...(['--primary-40', '--primary-50'] as const).flatMap((fg) =>
    (['--bg', '--surface-1', '--surface-2', '--surface-3'] as const).map(
      (bg) => [fg, bg, 3] as [string, string, number],
    ),
  ),
]

function PrBadge() {
  return (
    <span className="type-label-s inline-flex h-6 items-center rounded-xs bg-accent px-2 text-accent-ink">
      New PR
    </span>
  )
}

/** Action-ladder demo (spec 01 §3.2.1): hierarchy from shape, size and position, not hue. */
function ActionLadder() {
  const [tab, setTab] = useState<'week' | 'month'>('week')
  const [on, setOn] = useState(true)

  return (
    <div className="flex flex-col gap-4 rounded-l bg-surface-1 p-5">
      <Button size="l" variant="primary">
        Start workout
      </Button>
      <div className="flex gap-3">
        <Button variant="secondary">Edit plan</Button>
        <Button variant="ghost">Skip</Button>
      </div>
      <p className="type-body-m text-text-mid">
        Inline links are always underlined, like{' '}
        <a href="#colors" className="text-text-hi underline decoration-text-mid underline-offset-[3px]">
          this one
        </a>
        , because color cannot tell them apart.
      </p>
      <div role="tablist" aria-label="Range" className="flex gap-1">
        {(['week', 'month'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={[
              'type-button pressable h-12 rounded-s px-4',
              tab === value ? 'bg-surface-2 text-text-hi' : 'text-text-mid',
            ].join(' ')}
          >
            {value}
          </button>
        ))}
      </div>
      <button
        role="switch"
        aria-checked={on}
        aria-label="Example toggle"
        onClick={() => setOn((v) => !v)}
        // 48px hit area via the pseudo-element (same pattern as Button s)
        className={[
          "relative h-8 w-14 rounded-full transition-colors after:absolute after:-inset-2 after:content-['']",
          on ? 'bg-primary' : 'bg-surface-3',
        ].join(' ')}
      >
        {/* Position, not color, carries the state. Only transform animates. */}
        <span
          className={[
            'absolute left-1 top-1 size-6 rounded-full transition-[transform,background-color] duration-[var(--dur-fast)] ease-snappy',
            on ? 'translate-x-6 bg-primary-ink' : 'translate-x-0 bg-text-mid',
          ].join(' ')}
        />
      </button>
    </div>
  )
}

/** Chart demo: data marks only from --primary-40 up, one gold PR mark, on --surface-1. */
function ChartDemo() {
  const bars: [number, string][] = [
    [40, 'bg-primary-40'],
    [55, 'bg-primary-50'],
    [48, 'bg-primary-60'],
    [70, 'bg-primary-75'],
    [64, 'bg-primary-75'],
    [100, 'bg-accent'], // the record
    [82, 'bg-primary'], // current
  ]
  return (
    <div className="flex h-32 items-end gap-2 rounded-l bg-surface-1 p-5" role="img" aria-label="Demo chart">
      {bars.map(([height, color], index) => (
        <div key={index} className={`flex-1 rounded-xs ${color}`} style={{ height: `${height}%` }} />
      ))}
    </div>
  )
}

/** Re-renders when the toolbar edits a token (the parent passes a fresh `version`), so values stay live. */
export function ColorsSection(_props: { version: number }) {
  // Read live on every render: this section only re-renders when the toolbar bumps tokensVersion
  const bg = resolveToken('--bg')
  const swatches = SWATCHES.map((name) => {
    const rgb = resolveToken(name)
    return { name, hex: toHex(rgb), ratio: contrast(rgb, bg) }
  })
  const pairs = PAIRS.map(([fg, bg, needed]) => ({
    fg,
    bg,
    needed,
    ratio: contrast(resolveToken(fg), resolveToken(bg)),
  }))

  return (
    <Section id="colors" title="Colors">
      <Caption>Tokens (contrast vs --bg, before grain)</Caption>
      <ul className="grid grid-cols-2 gap-3">
        {swatches.map(({ name, hex, ratio }) => (
          <li key={name} className="flex items-center gap-3">
            <span
              className="size-10 shrink-0 rounded-s border border-line"
              style={{ backgroundColor: `var(${name})` }}
            />
            <span className="min-w-0">
              <span className="type-body-s block truncate text-text-hi">{name}</span>
              <span className="tabular type-body-s block text-text-mid">
                {hex} · {ratio.toFixed(2)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <Caption>Primary ramp (10-30 structure only, data marks 40 and up)</Caption>
      <div className="flex gap-1">
        {RAMP.map((step) => (
          <div key={step} className="flex-1">
            <div
              className="h-10 rounded-xs border border-line"
              style={{ backgroundColor: step === 100 ? 'var(--primary)' : `var(--primary-${step})` }}
            />
            <div className={`type-label-s tabular mt-1 ${step <= 30 ? 'text-text-low' : 'text-text-mid'}`}>
              {step}
            </div>
          </div>
        ))}
      </div>

      <Caption>Primary + accent pairing (gold only here: goal reached, PR)</Caption>
      <div className="flex items-center gap-5 rounded-l bg-surface-1 p-5">
        <Button>Primary</Button>
        <ProgressRing value={1} size="s" tone="accent" />
        <PrBadge />
      </div>

      <Caption>Primary vs danger side by side</Caption>
      <div className="flex gap-3">
        <Button variant="primary" className="flex-1">
          Save
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
            </svg>
          }
        >
          Delete workout
        </Button>
      </div>

      <Caption>Action ladder: exactly one chalk-filled button</Caption>
      <ActionLadder />

      <Caption>Chart marks: chalk shades 40+, gold for the record</Caption>
      <ChartDemo />

      <Caption>Contrast of every spec pairing (live)</Caption>
      <div className="overflow-x-auto rounded-l bg-surface-1 p-3">
        <table className="tabular type-body-s w-full">
          <thead>
            <tr className="text-left text-text-mid">
              <th className="py-1 pr-2 font-semibold">Foreground</th>
              <th className="py-1 pr-2 font-semibold">Background</th>
              <th className="py-1 pr-2 font-semibold">Ratio</th>
              <th className="py-1 font-semibold">Needs</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(({ fg, bg, ratio, needed }) => (
              <tr key={`${fg}-${bg}`} className={ratio >= needed ? 'text-text-hi' : 'text-text-mid'}>
                <td className="py-1 pr-2">{fg}</td>
                <td className="py-1 pr-2">{bg}</td>
                <td className="py-1 pr-2">{ratio.toFixed(2)}</td>
                <td className="py-1">
                  {ratio >= needed ? `pass ${needed}:1` : `below ${needed}:1`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note>
        Pairs marked "below" are the ones the spec restricts (for example small --text-low only on bg and
        surface-1). Grain shifts every value by a few points: measure on the iPhone with it on.
      </Note>
    </Section>
  )
}
