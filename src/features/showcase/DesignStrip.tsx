/** Design system strip (spec 20 §6.10, S-S2): colours, type and easing curves, all read from the tokens. */
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { gsap, useGSAP } from '../../lib/gsap'
import { bezier, duration, ease } from '../../lib/motion'

const SWATCHES = [
  { name: 'Black', role: 'the rule', token: '--bg', fill: 'bg-bg' },
  { name: 'Chalk', role: 'the voice', token: '--primary', fill: 'bg-primary' },
  { name: 'Gold', role: 'the reward', token: '--accent', fill: 'bg-accent' },
]

const CURVES = ['snappy', 'soft', 'bouncy'] as const

// Plot of a curve in SVG units, with headroom for the overshoot of `bouncy`
const W = 80
const H = 48
const PAD = 12

/** The easing graph: time to the right, progress up. The curve is the cubic-bezier itself. */
function curvePath(curve: (typeof CURVES)[number]): string {
  const [x1, y1, x2, y2] = bezier[curve].split(',').map(Number) as [number, number, number, number]
  return `M0 ${H} C${x1 * W} ${H - y1 * H} ${x2 * W} ${H - y2 * H} ${W} 0`
}

/** Value of a token on the page, so the strip never drifts from tokens.css. */
const tokenValue = (token: string): string => getComputedStyle(document.documentElement).getPropertyValue(token).trim()

/** "'Bebas Neue', sans-serif" -> "Bebas Neue". */
const firstFamily = (stack: string): string => stack.split(',')[0]!.replace(/["']/g, '').replace(/ Variable$/, '')

export function DesignStrip() {
  const rootRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [values, setValues] = useState<Record<string, string>>({})

  useEffect(() => {
    const tokens = [...SWATCHES.map((s) => s.token), '--font-display', '--font-text']
    // Computed styles exist only after mount
    // oxlint-disable-next-line react/set-state-in-effect
    setValues(Object.fromEntries(tokens.map((token) => [token, tokenValue(token)])))
  }, [])

  const { contextSafe } = useGSAP({ scope: rootRef })

  // SC7: x runs with time, y with the curve, so each dot traces its own graph
  // oxlint-disable-next-line react/refs -- contextSafe only wraps; the body runs in the click handler
  const play = contextSafe(() => {
    const dots = gsap.utils.toArray<SVGCircleElement>('[data-dot]', rootRef.current)
    dots.forEach((dot) => {
      gsap.killTweensOf(dot)
      if (reduced) {
        gsap.set(dot, { x: W, y: -H })
        gsap.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
        return
      }
      gsap.fromTo(dot, { x: 0 }, { x: W, duration: duration.emphasis, ease: ease.linear })
      gsap.fromTo(dot, { y: 0 }, { y: -H, duration: duration.emphasis, ease: ease[dot.dataset.dot as (typeof CURVES)[number]] })
    })
  })

  return (
    <div ref={rootRef} className="flex flex-col gap-4 rounded-l bg-surface-1 p-[var(--card-pad)]">
      <h3 className="type-title-s text-text-hi">Design system</h3>
      <ul aria-label="Colours" className="grid grid-cols-3 gap-2">
        {SWATCHES.map((swatch) => (
          <li key={swatch.token} className="flex min-w-0 flex-col gap-1">
            <span aria-hidden="true" className={`h-14 rounded-m border border-line ${swatch.fill}`} />
            <span className="type-label text-text-hi">{swatch.name}</span>
            <span className="type-body-s text-text-mid">{swatch.role}</span>
            <span className="type-body-s tabular text-text-low">{values[swatch.token]}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1">
        <p className="type-display-m text-text-hi">Hold to log · 82.5 kg</p>
        <p className="type-body-s text-text-low">{firstFamily(values['--font-display'] ?? '')} for headlines and numbers</p>
        <p className="type-body-m mt-2 text-text-hi">Every set counts.</p>
        <p className="type-body-s text-text-low">{firstFamily(values['--font-text'] ?? '')} for text</p>
      </div>
      <ul aria-label="Easing curves" className="grid grid-cols-3 gap-2">
        {CURVES.map((curve) => (
          <li key={curve} className="flex min-w-0 flex-col items-center gap-1">
            <svg aria-hidden="true" viewBox={`${-PAD / 2} ${-PAD} ${W + PAD} ${H + 1.5 * PAD}`} className="w-full max-w-32">
              <path d={curvePath(curve)} fill="none" strokeWidth={1.5} className="stroke-primary-60" />
              <circle data-dot={curve} cx={0} cy={H} r={4} className="fill-primary-text" />
            </svg>
            <span className="type-label-s text-text-mid">{curve}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="s" className="-ml-3 self-start" onClick={play}>
        Play
      </Button>
    </div>
  )
}
