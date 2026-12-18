import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'

interface CardBase {
  /** Optional --line hairline, for a card sitting directly on --bg. */
  outlined?: boolean
  /** Nested cards step up one surface. */
  nested?: boolean
  compact?: boolean
  title?: string
  label?: string
  children?: ReactNode
  className?: string
}

export interface StaticCardProps extends CardBase, Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  pressable?: false
}

export interface PressableCardProps extends CardBase {
  pressable: true
  onClick: () => void
  /** Spoken name of the whole card (a pressable card is one button). */
  'aria-label'?: string
}

/** Surface with elevation through lightness – no shadow (spec 01 §8.2). */
export function Card(props: StaticCardProps | PressableCardProps) {
  const { nested = false, compact = false, outlined = false, title, label, children, className = '' } = props

  const surface = nested ? 'bg-surface-2' : 'bg-surface-1'
  const base = [
    'card rounded-l text-left',
    compact ? 'p-[var(--card-pad-compact)]' : 'p-[var(--card-pad)]',
    outlined ? 'border border-line' : '',
    className,
  ].join(' ')

  // A pressable card is a <button>: only phrasing content is allowed inside
  const Header = props.pressable ? 'span' : 'header'
  const Title = props.pressable ? 'span' : 'h3'
  const content = (
    <>
      {title || label ? (
        <Header className="mb-3 flex items-baseline justify-between gap-3">
          {title ? <Title className="type-title-s text-text-hi">{title}</Title> : null}
          {label ? <span className="type-label text-text-mid">{label}</span> : null}
        </Header>
      ) : null}
      {children}
    </>
  )

  if (props.pressable) {
    // A real <button>: press = scale 0.98 and one surface step up
    return (
      <button
        type="button"
        onClick={props.onClick}
        aria-label={props['aria-label']}
        style={{ '--press-scale': 0.98 } as CSSProperties}
        className={[
          base,
          'pressable block w-full select-none',
          nested
            ? 'bg-surface-2 hover:bg-surface-3 active:bg-surface-3'
            : 'bg-surface-1 hover:bg-surface-2 active:bg-surface-2',
        ].join(' ')}
      >
        {content}
      </button>
    )
  }

  const {
    pressable: _p,
    nested: _n,
    outlined: _o,
    compact: _c,
    title: _t,
    label: _l,
    children: _ch,
    className: _cn,
    ...divProps
  } = props
  return (
    <div {...divProps} className={`${base} ${surface}`}>
      {content}
    </div>
  )
}
