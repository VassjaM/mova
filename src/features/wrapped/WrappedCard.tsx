import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Card } from '../../components/Card'
import { useCacheValue } from '../../lib/cacheStore'
import { useToday } from '../workouts/useToday'
import { prefetchWrapped, purgeWrappedIfClosed, wrappedSeenStore, wrappedStore } from './useWrappedStats'
import { wrappedYearFor } from './window'

/**
 * Today card (spec 09 §6.5): only from 1 Dec to 31 Jan, below START WORKOUT. Static (Today is
 * visited many times a day), no gold, not chalk-filled. Prefetches the stats while it is shown.
 */
export function WrappedCard({ userId }: { userId: string }) {
  const navigate = useNavigate()
  const today = useToday()
  const year = wrappedYearFor(today)
  const cache = useCacheValue(wrappedStore, userId)
  const seen = useCacheValue(wrappedSeenStore, userId)
  // The config is only needed for the demo line: loaded on demand so Today's chunk stays small
  const [minWorkouts, setMinWorkouts] = useState<number | null>(null)
  useEffect(() => {
    if (year === null) return
    void import('./engine/config').then((m) => setMinWorkouts(m.loadWrappedConfig(year).config.rules.minWorkouts))
  }, [year])

  // Outside the window nothing stays on the device; inside it the stats are fetched ahead of the tap
  useEffect(() => {
    purgeWrappedIfClosed(today)
    if (year !== null) prefetchWrapped(userId, year)
  }, [today, year, userId])

  if (year === null) return null

  const known = cache && cache.year === year
  const demo = known && minWorkouts !== null && cache.stats.totalWorkouts < minWorkouts
  const line = demo
    ? 'A demo with sample data.'
    : seen && seen.year === year
      ? 'Watch again.'
      : 'Your year in training.'

  return (
    <Card pressable onClick={() => navigate('/wrapped', { state: { from: 'today' } })}>
      <span className="type-label block text-text-mid">WRAPPED</span>
      <span className="type-display-m block text-text-hi">YOUR {year}</span>
      <span className="type-body-s block text-text-low">{line}</span>
    </Card>
  )
}
