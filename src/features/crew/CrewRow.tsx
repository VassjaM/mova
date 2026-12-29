import { useRef, useState } from 'react'
import { Card } from '../../components/Card'
import { EmptyValue } from '../../components/EmptyValue'
import { LivingBlob } from '../../components/LivingBlob'
import { ProgressRing } from '../../components/ProgressRing'
import { RollingNumber } from '../../components/RollingNumber'
import { gsap, useGSAP } from '../../lib/gsap'
import { duration, ease } from '../../lib/motion'
import { crewMood } from '../blob/mood'
import { displayName, rowAriaLabel, rowSummary, subline, thisWeekCount, type CrewRow as Row, type CrewTag } from './crew'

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
  /** Opens the member. Without it the row is a static card. */
  onOpen?: () => void
}

/** One member of the crew list (spec 08 §4.1.1). Chalk only; no ranking, no negative wording. */
export function CrewRow({ row, today, tag, showCounts, ringReady, animate, onOpen }: CrewRowProps) {
  const sub = subline(row, today)
  const count = thisWeekCount(row)
  const goal = row.week_goals?.[0] ?? null
  const tagRef = useRef<HTMLSpanElement>(null)
  const previousTag = useRef(tag)

  // CW3: old and new tag crossfade in one grid cell; the cell width snaps to the new tag (spec 10 §7.2).
  // `ghostTag` keeps the old tag mounted until its fade has finished. Opacity only, so reduced motion is identical.
  const [lastTag, setLastTag] = useState(tag)
  const [ghostTag, setGhostTag] = useState<CrewTag | null>(null)
  if (tag !== lastTag) {
    setLastTag(tag)
    setGhostTag(animate && showCounts ? lastTag : null)
  }

  useGSAP(
    () => {
      const changed = previousTag.current !== tag
      previousTag.current = tag
      if (!changed || !animate) return
      const cell = tagRef.current
      const incoming = cell?.querySelector<HTMLElement>('[data-tag="new"]')
      const outgoing = cell?.querySelector<HTMLElement>('[data-tag="old"]')
      if (incoming) gsap.fromTo(incoming, { opacity: 0 }, { opacity: 1, duration: duration.fast, ease: ease.snappy, clearProps: 'opacity' })
      if (outgoing) gsap.to(outgoing, { opacity: 0, duration: duration.fast, ease: ease.snappy, onComplete: () => setGhostTag(null) })
    },
    { dependencies: [tag, animate], revertOnUpdate: false },
  )

  const content = (
    <span className="flex items-center gap-3">
      {/* The face only repeats this row's text: the tag chip and "Goal met" (spec 16 section 5.3) */}
      <LivingBlob
        username={row.username}
        size="m"
        ring={row.is_me}
        panel="crew"
        own={row.is_me}
        playList="rows"
        mood={crewMood({ plain: false, tag, goalMet: sub.goalMet, showCounts })}
      />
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
      {showCounts && (tag || ghostTag) ? (
        <span ref={tagRef} className="relative grid shrink-0">
          {ghostTag ? (
            // With a new tag the old chip floats on top (right-aligned), so only the new tag sizes the cell (CW3, R10-N2)
            <span data-tag="old" aria-hidden="true" className={tag ? 'pointer-events-none absolute right-0 top-0' : 'col-start-1 row-start-1'}>
              <TagChip tag={ghostTag} />
            </span>
          ) : null}
          {tag ? (
            <span data-tag="new" className="col-start-1 row-start-1">
              <TagChip tag={tag} />
            </span>
          ) : null}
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
  )

  if (!onOpen) {
    // Nothing to press: the summary is read as text, the visible parts only repeat it
    return (
      <Card compact className="flex min-h-18 flex-col justify-center">
        <span className="sr-only">{rowSummary(row, today, showCounts ? tag : null, showCounts)}</span>
        <span aria-hidden="true">{content}</span>
      </Card>
    )
  }

  return (
    <Card pressable compact onClick={onOpen} aria-label={rowAriaLabel(row, today, showCounts ? tag : null, showCounts)} className="min-h-18">
      {content}
    </Card>
  )
}
