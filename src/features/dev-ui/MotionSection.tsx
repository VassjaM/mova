import { useEffect, useState } from 'react'
import {
  SPLASH_DELAY_MS,
  clearSplashTimings,
  readSplashTimings,
  replaySplash,
  type SplashTiming,
} from '../../app/splash'
import { Button } from '../../components/Button'
import { duration } from '../../lib/motion'
import { Caption, Note, Section } from './Section'

const EASES = ['snappy', 'soft', 'bouncy', 'drawer'] as const
const DURATIONS = ['press', 'fast', 'base', 'slow', 'exit', 'emphasis', 'hold', 'stagger'] as const

// Static class names so Tailwind generates them
const easeClass = {
  snappy: 'ease-snappy',
  soft: 'ease-soft',
  bouncy: 'ease-bouncy',
  drawer: 'ease-drawer',
} as const

/** A dot travelling along a track. Replay flips the target, the CSS transition does the rest. */
function Track({ label, ease, durationVar }: { label: string; ease: string; durationVar: string }) {
  const [right, setRight] = useState(false)
  return (
    <div className="flex items-center gap-3">
      <span className="type-label-s w-24 shrink-0 text-text-mid">{label}</span>
      <div className="relative h-6 flex-1 rounded-full bg-surface-2">
        <div
          className={`absolute left-1 top-1 size-4 rounded-full bg-primary ${ease}`}
          style={{
            transform: right ? 'translateX(calc(var(--track-w) - 100%))' : 'translateX(0)',
            transitionProperty: 'transform',
            transitionDuration: `var(${durationVar})`,
          }}
          ref={(node) => {
            // Track width minus the dot and both gutters, measured once per render
            const track = node?.parentElement
            if (node && track) node.style.setProperty('--track-w', `${track.clientWidth - 8}px`)
          }}
        />
      </div>
      <Button
        size="s"
        variant="secondary"
        onClick={() => setRight((v) => !v)}
        aria-label={`Replay ${label}`}
      >
        Play
      </Button>
    </div>
  )
}

/** CSS twin (ms) and motion.ts (s) must match. */
function SyncCheck() {
  const style = getComputedStyle(document.documentElement)
  const rows = (Object.keys(duration) as (keyof typeof duration)[]).map((name) => {
    // spinnerPulse -> --dur-spinner-pulse
    const cssName = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    const css = parseFloat(style.getPropertyValue(`--dur-${cssName}`))
    const ts = duration[name] * 1000
    return { name, css, ts, same: Math.abs(css - ts) < 0.5 }
  })
  return (
    <div className="tabular type-body-s grid grid-cols-4 gap-x-3 rounded-l bg-surface-1 p-4 text-text-mid">
      {rows.map(({ name, css, ts, same }) => (
        <div key={name} className="contents">
          <span className="text-text-hi">{name}</span>
          <span>css {css}ms</span>
          <span>ts {ts}ms</span>
          <span className={same ? 'text-text-hi' : 'text-danger'}>
            {same ? 'match' : 'DIFFERENT'}
          </span>
        </div>
      ))}
    </div>
  )
}

/** Last boot timings (ms until the first view committed), newest first, to tune the delay. */
function SplashTimings() {
  const [timings, setTimings] = useState<SplashTiming[]>([])
  // Read once on mount (after the shell's own mount effect recorded this load)
  useEffect(() => {
    queueMicrotask(() => setTimings(readSplashTimings()))
  }, [])
  if (timings.length === 0)
    return <p className="type-body-s text-text-mid">No boots recorded yet.</p>
  const sorted = timings.map((t) => t.ms).sort((x, y) => x - y)
  const median = sorted[Math.floor(sorted.length / 2)]
  return (
    <div className="tabular type-body-s flex flex-col gap-1 text-text-mid">
      <span className="text-text-hi">
        median {median} ms · max {sorted[sorted.length - 1]} ms · delay {SPLASH_DELAY_MS} ms
      </span>
      {[...timings].reverse().map((t, i) => (
        <span key={i}>
          {t.ms} ms · {t.nav}
        </span>
      ))}
      <div>
        <Button
          size="s"
          variant="secondary"
          onClick={() => {
            clearSplashTimings()
            setTimings([])
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  )
}

export function MotionSection() {
  return (
    <Section id="motion" title="Motion">
      <Caption>Eases (600ms travel, press Play)</Caption>
      <div className="flex flex-col gap-3">
        {EASES.map((name) => (
          <Track key={name} label={name} ease={easeClass[name]} durationVar="--dur-emphasis" />
        ))}
      </div>

      <Caption>Launch splash (replays the exit; honors reduced motion)</Caption>
      <div>
        <Button size="s" variant="secondary" onClick={replaySplash}>
          Replay splash
        </Button>
      </div>

      <Caption>Boot timings (ms to the first view, last 10)</Caption>
      <SplashTimings />

      <Caption>Durations (snappy ease)</Caption>
      <div className="flex flex-col gap-3">
        {DURATIONS.map((name) => (
          <Track
            key={name}
            label={`${name} ${duration[name] * 1000}ms`}
            ease="ease-snappy"
            durationVar={`--dur-${name}`}
          />
        ))}
      </div>

      <Caption>Press / release asymmetry</Caption>
      <div className="flex items-center gap-4">
        <Button variant="secondary">Press and hold me</Button>
        <Note>In: 100ms. Out: 160ms. Reduced motion: color only.</Note>
      </div>

      <Caption>CSS vars vs motion.ts</Caption>
      <SyncCheck />
    </Section>
  )
}
