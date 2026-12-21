import { useEffect } from 'react'
import { Button } from '../components/Button'
import { markAppReady } from './splash'

/**
 * Calm inline state for a failed chunk import, in place of a route or sheet body (spec 10 §3.4).
 * Online: the hashed file is gone (new deploy). Offline: it was never fetched.
 */
export function ChunkError({ onRetry }: { onRetry: () => void }) {
  // On a cold deep link no real page runs markAppReady: lift the splash so this state is visible
  useEffect(() => markAppReady(), [])
  const online = navigator.onLine
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p className="type-body-m text-text-mid">
        {online ? 'MOVA was updated in the meantime.' : 'This part of MOVA needs a connection to load. Connect and try again.'}
      </p>
      <Button variant="secondary" size="m" onClick={online ? () => window.location.reload() : onRetry}>
        {online ? 'RELOAD' : 'TRY AGAIN'}
      </Button>
    </div>
  )
}
