import { useEffect, useRef, useState } from 'react'
import { Caption, Note, Section } from './Section'

const STYLES = [
  ['display-hero', '144px', 'Bebas'],
  ['display-xl', '96px', 'Bebas'],
  ['display-l', '64px', 'Bebas'],
  ['display-m', '44px', 'Bebas'],
  ['display-s', '32px', 'Bebas'],
  ['display-xs', '24px', 'Bebas'],
  ['title-l', '28px', 'Jakarta'],
  ['title-m', '22px', 'Jakarta'],
  ['title-s', '18px', 'Jakarta'],
  ['body-l', '17px', 'Jakarta'],
  ['body-m', '15px', 'Jakarta'],
  ['body-s', '13px', 'Jakarta'],
  ['label', '13px', 'Jakarta'],
  ['label-s', '12px', 'Jakarta'],
  ['button', '15px', 'Jakarta'],
] as const

// Static class names so Tailwind can see every utility
const CLASS: Record<(typeof STYLES)[number][0], string> = {
  'display-hero': 'type-display-hero',
  'display-xl': 'type-display-xl',
  'display-l': 'type-display-l',
  'display-m': 'type-display-m',
  'display-s': 'type-display-s',
  'display-xs': 'type-display-xs',
  'title-l': 'type-title-l',
  'title-m': 'type-title-m',
  'title-s': 'type-title-s',
  'body-l': 'type-body-l',
  'body-m': 'type-body-m',
  'body-s': 'type-body-s',
  label: 'type-label',
  'label-s': 'type-label-s',
  button: 'type-button',
}

const DIGITS = '0123456789'

/** Cycles digits and measures the box: a tabular font keeps the width constant. */
function DigitWidthTest({ fontClass, name }: { fontClass: string; name: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [digit, setDigit] = useState(0)
  const [range, setRange] = useState<{ min: number; max: number } | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setDigit((d) => (d + 1) % 10), 400)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const width = ref.current?.getBoundingClientRect().width
    if (width === undefined) return
    setRange((r) => ({ min: Math.min(r?.min ?? width, width), max: Math.max(r?.max ?? width, width) }))
  }, [digit])

  const spread = range ? range.max - range.min : 0
  return (
    <div className="flex items-center justify-between gap-3 rounded-m bg-surface-1 p-4">
      <span ref={ref} className={`${fontClass} tabular inline-block text-text-hi`}>
        {DIGITS[digit].repeat(3)}
      </span>
      <span className="type-body-s tabular text-text-mid">
        {name}: width spread {spread.toFixed(2)}px {range && spread < 0.5 ? '(stable)' : ''}
      </span>
    </div>
  )
}

export function TypographySection() {
  return (
    <Section id="type" title="Typography">
      <Caption>Type scale</Caption>
      <div className="flex flex-col gap-5">
        {STYLES.map(([name, size, font]) => (
          <div key={name}>
            <div className="type-label-s mb-1 text-text-mid">
              type-{name} · {size} · {font}
            </div>
            <div className={`${CLASS[name]} text-text-hi`}>
              {font === 'Bebas' ? '82.5 kg' : name.startsWith('title') ? 'Bench press' : 'Last time 80 kg × 8'}
            </div>
          </div>
        ))}
      </div>

      <Caption>Digit width test (0-9 cycling)</Caption>
      <DigitWidthTest fontClass="type-display-l" name="Bebas" />
      <DigitWidthTest fontClass="type-title-l" name="Jakarta" />

      <Caption>Text-box trim (outlines show the line box)</Caption>
      <div className="flex gap-4">
        <div className="flex-1">
          <div className="type-label-s mb-2 text-text-mid">trimmed (cap to baseline)</div>
          <div className="type-display-l inline-block outline outline-1 outline-text-low">65</div>
        </div>
        <div className="flex-1">
          <div className="type-label-s mb-2 text-text-mid">untrimmed</div>
          <div className="type-display-l inline-block outline outline-1 outline-text-low [text-box:normal]">
            65
          </div>
        </div>
      </div>
      <Note>
        Safari 18.2+ and Chromium trim; others ignore it harmlessly. Labels like "HOLD TO LOG" must not wrap
        at 390px width.
      </Note>
    </Section>
  )
}
