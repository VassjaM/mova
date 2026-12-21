import { Button } from '../components/Button'

/**
 * Calm inline state for a failed chunk import, in place of a route or sheet body (spec 10 §3.4).
 * Online: the hashed file is gone (new deploy). Offline: it was never fetched.
 */
export function ChunkError({ onRetry }: { onRetry: () => void }) {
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
