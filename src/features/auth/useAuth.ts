import { createContext, useContext } from 'react'
import type { Profile } from './profileCache'

export type AuthState =
  | { status: 'unconfigured' }
  | { status: 'signedOut'; notice?: 'sessionEnded'; manual?: boolean }
  | { status: 'loadingProfile'; userId: string }
  | { status: 'signedIn'; userId: string; email: string; profile: Profile }
  | { status: 'profileError'; userId: string } // fetch failed and there is no cache

export interface AuthContextValue {
  state: AuthState
  /** Replace the profile after an edit (state and cache). */
  setProfile(profile: Profile): void
  /** Load the profile again (after an error). */
  retryProfile(): void
  /** Ends the session on this device only (spec 05 §19 F6). */
  logout(): Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** The signed-in profile. Only for components rendered behind <RequireAuth>. */
export function useSignedIn(): { userId: string; email: string; profile: Profile } {
  const { state } = useAuth()
  if (state.status !== 'signedIn') throw new Error('useSignedIn used while signed out')
  return state
}
