import { Caption, Section } from './Section'

const SPACING = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const
const RADII = ['xs', 's', 'm', 'l', 'xl', 'full'] as const

const radiusClass: Record<(typeof RADII)[number], string> = {
  xs: 'rounded-xs',
  s: 'rounded-s',
  m: 'rounded-m',
  l: 'rounded-l',
  xl: 'rounded-xl',
  full: 'rounded-full',
}

export function SpacingSection() {
  return (
    <Section id="spacing" title="Spacing & radius">
      <Caption>4px grid (Tailwind spacing units)</Caption>
      <div className="flex flex-col gap-2">
        {SPACING.map((unit) => (
          <div key={unit} className="flex items-center gap-3">
            <span className="type-label-s tabular w-16 text-text-mid">
              {unit} · {unit * 4}px
            </span>
            <div className="h-3 rounded-xs bg-primary-50" style={{ width: `calc(var(--spacing) * ${unit})` }} />
          </div>
        ))}
      </div>

      <Caption>Radius tokens</Caption>
      <div className="grid grid-cols-3 gap-3">
        {RADII.map((name) => (
          <div key={name} className="flex flex-col items-start gap-1">
            <div className={`size-16 bg-surface-2 ${radiusClass[name]}`} />
            <span className="type-label-s text-text-mid">radius-{name}</span>
          </div>
        ))}
      </div>

      <Caption>Concentric radius: inner = outer − padding (24 − 16 = 8)</Caption>
      <div className="rounded-l bg-surface-1 p-4">
        <div className="flex h-16 items-center justify-center rounded-[calc(var(--radius-l)-var(--spacing)*4)] bg-surface-2">
          <span className="type-label text-text-mid">8px inside 24px</span>
        </div>
      </div>
    </Section>
  )
}
