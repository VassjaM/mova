import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { markAppReady } from '../../app/splash'
import { Button } from '../../components/Button'
import { lockDocumentScroll } from '../../lib/scrollLock'
import { useSignedIn } from '../auth/useAuth'
import { nameOf } from '../auth/profileCache'
import { useToday } from '../workouts/useToday'
import { buildDemoStory } from './demo'
import { loadWrappedConfig } from './engine/config'
import { buildStory } from './engine/story'
import { CloseIcon } from './icons'
import { useSlideParam } from './useSlideParam'
import { purgeWrappedIfClosed, useWrappedStats, wrappedSeenStore } from './useWrappedStats'
import { WrappedPlayer } from './WrappedPlayer'
import { wrappedYearFor } from './window'

/** Frame for the non-story states: ✕, a title and a message (spec 09 §6.4). */
function StatusFrame({ onClose, busy, children }: { onClose: () => void; busy?: boolean; children: ReactNode }) {
  useEffect(() => {
    markAppReady()
    return lockDocumentScroll()
  }, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <section
      aria-label="Wrapped"
      aria-busy={busy || undefined}
      className="fixed inset-0 z-[var(--z-sheet)] bg-bg text-text-hi"
    >
      <div className="mx-auto flex h-full w-full max-w-[var(--column-max)] flex-col px-safe pt-safe pb-safe">
        <div className="mt-2 flex items-center">
          <Button variant="ghost" size="icon" className="ml-auto" aria-label="Close Wrapped" icon={<CloseIcon />} onClick={onClose} />
        </div>
        <div className="flex flex-1 flex-col items-start justify-center gap-4">{children}</div>
      </div>
    </section>
  )
}

/** `/wrapped` (spec 09 §6.4): the real story, the demo, or a quiet state. The year is never in the URL. */
export default function WrappedPage() {
  const { userId, profile } = useSignedIn()
  const navigate = useNavigate()
  const location = useLocation()
  const today = useToday()
  // Frozen at open: a story running at midnight on 31 January finishes undisturbed (spec 09 §13)
  const [year] = useState(() => wrappedYearFor(today))
  const { stats, status, retry } = useWrappedStats(userId, year)
  const slideParam = useSlideParam()

  // Opened from Today: back goes there; a direct link or reload goes to Today without a history entry
  // Read once: writing ?s= must not change where close goes
  const [fromToday] = useState(() => (location.state as { from?: string } | null)?.from === 'today')
  const close = useCallback(() => {
    if (fromToday) navigate(-1)
    else navigate('/today', { replace: true })
  }, [fromToday, navigate])

  // Outside the window or refused by the server: nothing may stay on the device
  useEffect(() => {
    if (status === 'closed') purgeWrappedIfClosed(today)
  }, [status, today])

  // The story is built once from the data at open; a background refresh applies on the next open
  const [frozen, setFrozen] = useState(stats)
  if (!frozen && stats) setFrozen(stats)

  const displayName = nameOf(profile)
  // Written once per playthrough, not on every render while the outro shows
  const markSeen = useCallback(() => {
    if (year !== null) wrappedSeenStore.set(userId, { year })
  }, [userId, year])

  const story = useMemo(() => {
    if (!frozen || year === null) return null
    const { config, themes } = loadWrappedConfig(year)
    const isDemo = frozen.totalWorkouts < config.rules.minWorkouts
    return isDemo
      ? buildDemoStory(userId, year)
      : buildStory(config, themes, { ...frozen, year }, `${userId}:${year}`, { name: displayName })
  }, [frozen, userId, year, displayName])

  if (story) {
    return (
      <WrappedPlayer
        story={story}
        avatarName={profile.username}
        onClose={close}
        initialIndex={slideParam.initial}
        onIndexChange={slideParam.write}
        onOutro={story.demo ? undefined : markSeen}
      />
    )
  }

  if (year === null || status === 'closed') {
    return (
      <StatusFrame onClose={close}>
        <h1 className="type-display-s">WRAPPED</h1>
        <p className="type-body-m text-text-mid">Wrapped is not available right now. It comes back on 1 December.</p>
        <Button variant="secondary" size="m" onClick={close}>
          BACK
        </Button>
      </StatusFrame>
    )
  }

  if (status === 'offline') {
    return (
      <StatusFrame onClose={close}>
        <p className="type-body-m text-text-mid">Can't load your Wrapped. Check your connection.</p>
        <div className="flex gap-3">
          <Button variant="secondary" size="m" onClick={retry}>
            TRY AGAIN
          </Button>
          <Button variant="ghost" size="m" onClick={close}>
            BACK
          </Button>
        </div>
      </StatusFrame>
    )
  }

  return (
    <StatusFrame onClose={close} busy>
      <p className="type-label self-center text-text-mid">LOADING YOUR YEAR</p>
    </StatusFrame>
  )
}
