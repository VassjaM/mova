import { useId, useRef } from 'react'
import { useReducedMotion } from '../../animations/useReducedMotion'
import { Button } from '../../components/Button'
import { LivingBlob } from '../../components/LivingBlob'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease, sequence } from '../../lib/motion'
import { displayName, type CrewRow } from './crew'

interface Props {
  rows: readonly CrewRow[]
  open: boolean
  onToggle: () => void
  onOpenMember: (username: string) => void
}

/** Collapsed "taking a break" group (spec 08 §4.1.3): no dates, counts or rings in its rows. */
export function CrewBreakGroup({ rows, open, onToggle, onOpenMember }: Props) {
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const reduced = useReducedMotion()
  const wasOpen = useRef(open)

  // CW4: expanding is one group entrance; collapsing is instant
  useGSAP(
    () => {
      const expanded = open && !wasOpen.current
      wasOpen.current = open
      const items = listRef.current?.children
      if (!expanded || !items) return
      if (reduced) return void gsap.fromTo(items, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
      gsap.fromTo(items, { opacity: 0, y: sequence.crew.rowY }, { opacity: 1, y: 0, duration: duration.base, ease: ease.snappy, stagger: duration.stagger, clearProps: 'transform' })
    },
    { dependencies: [open, reduced], revertOnUpdate: false },
  )

  if (rows.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" size="m" className="w-full medium:w-auto medium:max-w-(--action-max)" aria-expanded={open} aria-controls={listId} onClick={onToggle}>
        {open ? 'HIDE TAKING A BREAK' : `SHOW ${rows.length} TAKING A BREAK`}
      </Button>
      <ul id={listId} ref={listRef} hidden={!open} className="flex flex-col medium:max-w-(--measure)">
        {rows.map((row) => (
          <li key={row.user_id}>
            <button
              type="button"
              onClick={() => onOpenMember(row.username)}
              aria-label={`${row.is_me ? 'You' : displayName(row)}. Open`}
              className="pressable row-hover flex min-h-14 w-full items-center gap-3 rounded-m px-1 text-left"
            >
              <LivingBlob username={row.username} size="s" ring={row.is_me} panel="crew" own={row.is_me} playList="break" />
              <span className="type-body-m min-w-0 truncate text-text-mid">{row.is_me ? 'You' : displayName(row)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
