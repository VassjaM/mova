export type AuthField = 'code' | 'username' | 'email' | 'password'

export interface AuthMessage {
  text: string
  field?: AuthField
  /** Offer the "Log in instead" link (email already registered). */
  loginLink?: boolean
}

interface ErrorLike {
  code?: string
  message?: string
  status?: number
  name?: string
}

const INVITE_TEXT: Record<string, string> = {
  missing: "This invite code doesn't exist. Check it or ask for a new one.",
  unknown: "This invite code doesn't exist. Check it or ask for a new one.",
  used: 'This invite was already used. Ask for a new one.',
  expired: 'This invite has expired. Ask for a new one.',
  revoked: 'This invite was cancelled. Ask for a new one.',
}

/** Message for an invite status returned by `check_signup` (spec 05 §8.2). */
export function inviteMessage(status: string): string {
  return INVITE_TEXT[status] ?? INVITE_TEXT.unknown
}

export function isNetworkError(error: unknown): boolean {
  const e = error as ErrorLike | null
  return (
    e?.name === 'AuthRetryableFetchError' ||
    (e instanceof TypeError && /fetch/i.test(e.message ?? '')) ||
    /failed to fetch|networkerror|load failed/i.test(e?.message ?? '')
  )
}

/** Maps a Supabase auth error to an English UI text and the field it belongs to (spec 05 §8.2). */
export function authMessage(error: unknown): AuthMessage {
  const e = (error ?? {}) as ErrorLike
  const message = e.message ?? ''
  const code = e.code ?? ''

  const invite = /invite_(missing|unknown|used|expired|revoked)/.exec(message)
  if (invite) return { text: inviteMessage(invite[1]), field: 'code' }
  if (message.includes('username_taken')) return { text: 'That username is taken. Try another one.', field: 'username' }
  if (message.includes('username_invalid')) return { text: '3–20 characters: a–z, 0–9 and _.', field: 'username' }

  if (code === 'user_already_exists' || /already registered/i.test(message)) {
    return { text: 'This email already has an account.', field: 'email', loginLink: true }
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') {
    return { text: 'Enter a valid email address.', field: 'email' }
  }
  if (code === 'weak_password') return { text: 'Use at least 8 characters.', field: 'password' }
  if (code === 'invalid_credentials') return { text: 'Email or password is wrong.', field: 'password' }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || e.status === 429) {
    return { text: 'Too many tries. Wait a minute and try again.' }
  }
  if (isNetworkError(error)) return { text: "Can't reach MOVA's server. Check your connection." }
  if (/database error saving new user/i.test(message)) {
    return { text: "Sign-up didn't work. The invite may have just been used. Ask for a new one." }
  }

  console.error(error)
  return { text: 'Something went wrong. Try again.' }
}

export const NO_SESSION_TEXT =
  'Almost there, but email confirmation is switched on in Supabase. Tell the admin.'
