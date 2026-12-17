import { useState } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { MorphLabel } from '../../components/MorphLabel'
import { sequence } from '../../lib/motion'
import { useFlash } from '../../lib/useFlash'
import { canShare, formatCode, inviteUrl, shareInvite, spokenCode } from './inviteLink'
import { expiryText, type InviteRow } from './inviteStatus'

function ShareIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </svg>
  )
}

/** One open invite: code, note, expiry and the three actions (spec 05 §9.9). */
interface Props {
  invite: InviteRow
  onRevoke: (code: string) => void
  /** A revoke request for this card is running. */
  revoking: boolean
  revokeError?: string
}

export function InviteCard({ invite, onRevoke, revoking, revokeError }: Props) {
  const [copied, flashCopied] = useFlash()
  const [armed, arm, disarm] = useFlash(sequence.auth.revokeArm)
  const [fallback, setFallback] = useState(false)
  const url = inviteUrl(invite.code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      flashCopied()
    } catch {
      // Clipboard blocked: show the link so it can be selected by hand
      setFallback(true)
    }
  }

  const revoke = () => {
    if (revoking) return
    if (armed) {
      // Disarm at once: a third tap must not send a second request
      disarm()
      onRevoke(invite.code)
    } else arm()
  }

  return (
    <div data-flip-id={`open-${invite.code}`}>
      <Card>
        {/* aria-label is not allowed on a paragraph: VoiceOver reads the spelled-out twin instead */}
        <p className="type-display-s tabular text-text-hi select-all" aria-hidden="true">
          {formatCode(invite.code)}
        </p>
        <span className="sr-only">{spokenCode(invite.code)}</span>
        {invite.note ? <p className="type-title-s mt-2 text-text-hi">{invite.note}</p> : null}
        <p className="type-body-s mt-1 text-text-low">{expiryText(invite)}</p>

        <div className="mt-4 flex flex-wrap gap-2">
          {canShare() ? (
            <Button variant="secondary" size="m" icon={<ShareIcon />} onClick={() => shareInvite(invite.code)}>
              SHARE
            </Button>
          ) : null}
          <Button variant="ghost" size="m" onClick={() => void copy()}>
            <MorphLabel active={copied} idle="COPY LINK" done="COPIED" />
          </Button>
          <Button variant="danger" size="s" icon={<TrashIcon />} loading={revoking} onClick={revoke}>
            <MorphLabel active={armed} idle="REVOKE" done="TAP AGAIN TO REVOKE" />
          </Button>
        </div>
        {revokeError ? <p className="type-body-s mt-3 text-danger">{revokeError}</p> : null}
        <span className="sr-only" aria-live="polite">
          {copied ? 'Link copied' : armed ? 'Tap again to revoke' : ''}
        </span>

        {fallback ? (
          <input
            readOnly
            value={url}
            aria-label="Invite link"
            onFocus={(e) => e.currentTarget.select()}
            className="type-body-s mt-3 h-12 w-full rounded-m bg-surface-2 px-4 text-text-hi"
          />
        ) : null}
      </Card>
    </div>
  )
}
