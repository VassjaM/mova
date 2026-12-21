import { useRef } from 'react'
import { Avatar } from '../../components/Avatar'
import { Card } from '../../components/Card'
import { EmptyValue } from '../../components/EmptyValue'
import { ProgressRing } from '../../components/ProgressRing'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease } from '../../lib/motion'
import { displayName, rowAriaLabel, subline, thisWeekCount, type CrewRow as Row, type CrewTag } from './crew'

export function TagChip({ tag }: { tag: CrewTag }) {
  return <span className="type-label-s inline-flex h-6 shrink-0 items-center rounded-full border border-text-hi px-2 text-text-hi">{tag}</span>
}

interface CrewRowProps {
  row: Row
  today: string
  tag: CrewTag | null
  /** False for a cache of an older week: only name and "trained" are shown (spec 08 §4.1.5). */
  showCounts: boolean
  /** The ring mounts (and draws) only once its row is revealed, so the draw plays in view (CW1). */
  ringReady: boolean
  /** The panel is visible: a tag change crossfades (CW3); otherwise it just swaps. */
  animate: boolean
  onOpen: () => void
}

/** One member of the crew list (spec 08 §4.1.1). Chalk only; no ranking, no negative wording. */
export function CrewRow({ row, today, tag, showCounts, ringReady, animate, onOpen }: CrewRowProps) {
  const sub = subline(row, today)
  const count = thisWeekCount(row)
  const goal = row.week_goals?.[0] ?? null
  const tagRef = useRef<HTMLSpanElement>(null)
  const previousTag = useRef(tag)

  // CW3: a new tag fades in place (the width snaps)
  useGSAP(
    () => {
      const changed = previousTag.current !== tag
      previousTag.current = tag
      if (!changed || !animate || !tag || !tagRef.current) return
      gsap.fromTo(tagRef.current, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy })
    },
    { dependencies: [tag, animate], revertOnUpdate: false },
  )

  return (
    <Card pressable compact onClick={onOpen} aria-label={rowAriaLabel(row, today, showCounts ? tag : null, showCounts)} className="min-h-18">
      <span className="flex items-center gap-3">
        <Avatar username={row.username} size="m" ring={row.is_me} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-2">
            <span className="type-title-s truncate text-text-hi">{displayName(row)}</span>
            {row.is_me ? <span className="type-label-s shrink-0 text-text-mid">YOU</span> : null}
          </span>
          <span className="type-body-s text-text-low">
            {sub.trained ? sub.trained.text : <EmptyValue />}
            {showCounts && sub.goalMet ? ' · Goal met' : ''}
          </span>
        </span>
        {showCounts && tag ? (
          <span ref={tagRef} className="shrink-0">
            <TagChip tag={tag} />
          </span>
        ) : null}
        {showCounts ? (
          goal !== null ? (
            <span className="flex shrink-0 items-center gap-2" aria-hidden="true">
              {ringReady ? <ProgressRing size="s" value={count / goal} snap={!animate} /> : <span className="size-10" />}
              <span className="type-display-xs tabular text-text-hi">
                <RollingNumber value={count} snap={!animate} />/{goal}
              </span>
            </span>
          ) : (
            <span className="flex shrink-0 items-baseline gap-1" aria-hidden="true">
              {count > 0 ? (
                <>
                  <span className="type-display-xs tabular text-text-hi">
                    <RollingNumber value={count} snap={!animate} />
                  </span>
                  <span className="type-label-s text-text-mid">{count === 1 ? 'WORKOUT' : 'WORKOUTS'}</span>
                </>
              ) : (
                <span className="type-display-xs">
                  <EmptyValue />
                </span>
              )}
            </span>
          )
        ) : null}
      </span>
    </Card>
  )
}
