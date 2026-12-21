import { useMemo } from 'react'
import { useShell } from '../../app/ShellContext'
import type { TabId } from '../../app/tabs'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { SheetBack, useSheetOrigin } from '../../components/SheetBack'
import { useSignedIn } from '../auth/useAuth'
import { readCatalogCache } from '../exercises/catalog'
import { useToday } from '../workouts/useToday'
import { useOutbox } from '../workouts/outbox'
import { weekStartOf } from '../workouts/week'
import { DaysBlock, MuscleBlock, RecordsBlock, ThisWeekBlock, WeeksBlock } from './MemberBlocks'
import { TagChip } from './CrewRow'
import { displayName, tagFor, viewerShares, withOwnPending } from './crew'
import { useCrew } from './useCrew'
import { useCrewMember } from './useCrewMember'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const joinedText = (joinedOn: string): string => `${MONTHS[Number(joinedOn.slice(5, 7)) - 1]} ${joinedOn.slice(0, 4)}`

const NOT_IN_CREW = "This member isn't in the crew anymore."

/** One crew member's week as the crew sees it (spec 08 §4.3). Aggregates only; nothing is pressable. */
export function MemberSheet({ params }: { tab: TabId; params: Record<string, string | undefined> }) {
  const { userId, profile } = useSignedIn()
  const { openSheet } = useShell()
  const origin = useSheetOrigin()
  const today = useToday()
  const weekStart = weekStartOf(today)
  const username = params.username?.toLowerCase()
  const crew = useCrew(userId, weekStart, true)
  const member = useCrewMember(username, weekStart)
  const outbox = useOutbox()

  const pendingDates = useMemo(
    () => outbox.filter((i) => i.userId === userId && i.status === 'pending' && i.weekStart === weekStart).map((i) => i.payload.workout_date),
    [outbox, userId, weekStart],
  )
  const rows = useMemo(() => (crew.rows ? withOwnPending(crew.rows, pendingDates) : null), [crew.rows, pendingDates])
  const row = rows?.find((r) => r.username === username) ?? null
  const sharing = crew.rows ? viewerShares(crew.rows) : profile.show_on_dashboard

  const groupLabels = useMemo(() => new Map((readCatalogCache(userId)?.groups ?? []).map((g) => [g.key, g.label])), [userId])
  const groupLabel = (key: string): string => groupLabels.get(key) ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')

  const detail = member.detail
  const isMe = row?.is_me ?? username === profile.username
  const settings = () => openSheet('profile')
  const sharingButton = (
    <Button variant="ghost" size="s" onClick={settings}>
      SHARING SETTINGS
    </Button>
  )

  // ----- unknown member: the overview is known and has no such row, or the RPC said null -----
  const unknown = (rows !== null && row === null) || (member.status === 'ready' && detail === null && row === null)
  if (unknown) {
    return (
      <div className="flex flex-col gap-[var(--section-gap)]">
        <SheetBack origin={origin} />
        <p className="type-body-m text-text-mid">{NOT_IN_CREW}</p>
      </div>
    )
  }

  // Until the overview is there, only a placeholder (the header needs the member's name and join date)
  if (row === null) {
    return (
      <div className="flex flex-col gap-[var(--section-gap)]">
        <SheetBack origin={origin} />
        {crew.status === 'offline' || crew.status === 'invalidWeek' ? (
          <div className="flex flex-col items-start gap-3">
            <p className="type-body-s text-text-mid">Can't load more right now.</p>
            <Button variant="secondary" size="m" onClick={crew.retry}>
              TRY AGAIN
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3" aria-busy="true">
            <div className="h-16 rounded-l bg-surface-1" />
            <div className="h-32 rounded-l bg-surface-1" />
          </div>
        )}
      </div>
    )
  }

  const name = isMe ? 'You' : displayName(row)
  // Locked wins over anything cached: the server answers it (reciprocity) and the overview agrees
  const locked = !isMe && (!sharing || (detail !== null && 'locked' in detail))
  const keepsPrivate = !isMe && !locked && (row.shares === false || (detail !== null && 'shares' in detail && detail.shares === false))
  // Your own preview of a sheet you do not share: header and the note only, which is what the crew sees
  const ownHidden = isMe && !sharing
  const full = !locked && !keepsPrivate && !ownHidden
  const tag = full && !crew.staleWeek ? tagFor(row, today, weekStart) : null
  const extras = detail !== null && 'shares' in detail && detail.shares === true ? detail : null

  return (
    <div className="flex flex-col gap-[var(--section-gap)] pb-2">
      <SheetBack origin={origin} />

      {isMe ? (
        <div className="flex flex-col items-start gap-2 rounded-m bg-surface-2 p-3">
          <p className="type-body-s text-text-mid">{sharing ? 'This is what your crew sees.' : 'Your crew sees only your name and avatar right now.'}</p>
          {sharing ? null : sharingButton}
        </div>
      ) : null}

      <div className="flex items-center gap-4">
        <Avatar username={row.username} size="l" ring={isMe} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="type-title-l text-text-hi [overflow-wrap:anywhere]">{name}</h2>
          <p className="type-body-s text-text-low">
            @{row.username} · in the crew since {joinedText(row.joined_on)}
          </p>
          {tag ? (
            <span>
              <TagChip tag={tag} />
            </span>
          ) : null}
        </div>
      </div>

      {locked ? (
        <div className="flex flex-col items-start gap-3">
          <p className="type-body-m text-text-mid">You don't see the crew's training while you keep yours private.</p>
          {sharingButton}
        </div>
      ) : null}
      {keepsPrivate ? <p className="type-body-m text-text-mid">{displayName(row)} keeps training private.</p> : null}

      {full ? (
        <>
          {/* Fixed slots, so a block that arrives later never remounts the ones before it */}
          <ThisWeekBlock row={row} />
          {extras ? <DaysBlock days={extras.days} groupLabel={groupLabel} /> : null}
          <WeeksBlock row={row} weekStart={weekStart} />
          {extras ? <MuscleBlock sets={extras.muscleSets} groupLabel={groupLabel} /> : null}
          {extras ? <RecordsBlock records={extras.records} today={today} /> : null}
          {!extras && member.offline ? (
            <div className="flex flex-col items-start gap-3">
              <p className="type-body-s text-text-mid">Can't load more right now.</p>
              <Button variant="secondary" size="m" onClick={() => void member.retry()}>
                TRY AGAIN
              </Button>
            </div>
          ) : null}
          {!extras && !member.offline ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              <div className="h-24 rounded-l bg-surface-1" />
              <div className="h-24 rounded-l bg-surface-1" />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
