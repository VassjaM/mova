import type { ReactNode } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { NotConfiguredScreen } from './GateScreens'
import { useAuth } from './useAuth'

/**
 * Guard of the start page (spec 11 §3.2). The auth state is known synchronously (spec 05 §4.3),
 * so a signed-in visitor is sent to Today before the landing chunk is even requested.
 */
export function SignedOutOnly({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const [params] = useSearchParams()
  const invite = params.get('invite')

  // An invite link on the plain address goes to sign-up, which greets with the inviter's name
  if (invite) return <Navigate to={`/signup?invite=${encodeURIComponent(invite)}`} replace />
  if (state.status === 'unconfigured') return <NotConfiguredScreen />
  if (state.status === 'signedOut') return children
  // signedIn, loadingProfile, profileError: Today's gate shows the splash or its own screen
  return <Navigate to="/today" replace />
}
