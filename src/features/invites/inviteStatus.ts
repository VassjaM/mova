export interface InviteRow {
  code: string
  note: string | null
  created_at: string
  expires_at: string | null
  used_at: string | null
  revoked_at: string | null
  used_by: { username: string; display_name: string | null } | null
}

export type InviteStatus = 'open' | 'used' | 'revoked' | 'expired'

/** Same precedence as `invite_status` in SQL (spec 05 §5.2). The server stays the authority at sign-up. */
export function statusOf(invite: InviteRow, now = Date.now()): InviteStatus {
  if (invite.revoked_at) return 'revoked'
  if (invite.used_at) return 'used'
  if (invite.expires_at && new Date(invite.expires_at).getTime() <= now) return 'expired'
  return 'open'
}

const DAY_MS = 24 * 60 * 60 * 1000

export function expiryText(invite: InviteRow, now = Date.now()): string {
  if (!invite.expires_at) return 'No expiry'
  const days = Math.floor((new Date(invite.expires_at).getTime() - now) / DAY_MS)
  if (days < 1) return 'Expires today'
  return `Expires in ${days} ${days === 1 ? 'day' : 'days'}`
}

/** "14 Dec" */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/**
 * Mirrors the delete policy (spec 09 §22.3): revoked, used by an account that no longer exists, or
 * expired and unused. Open invites and invites of existing members are never clearable. The server
 * stays the authority; this only decides which buttons to show.
 */
export function isClearable(invite: InviteRow, now = Date.now()): boolean {
  // An existing member's invite is never clearable, whatever else is set
  if (invite.used_by) return false
  if (invite.revoked_at || invite.used_at) return true
  return invite.expires_at !== null && new Date(invite.expires_at).getTime() <= now
}
