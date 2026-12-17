import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { AuthContext, type AuthContextValue, type AuthState } from './useAuth'
import {
  clearCachedProfile,
  PROFILE_COLUMNS,
  readCachedProfile,
  readStoredUser,
  writeCachedProfile,
  type Profile,
} from './profileCache'

/**
 * Decided synchronously before the first render, so a normal start never waits for the network
 * (spec 05 §4.3): no stored session -> signed out; session + cached profile -> signed in at once.
 */
function initialState(): AuthState {
  if (!supabase) return { status: 'unconfigured' }
  const user = readStoredUser()
  if (!user) return { status: 'signedOut' }
  const cached = readCachedProfile()
  if (cached && cached.id === user.id) {
    return { status: 'signedIn', userId: user.id, email: user.email, profile: cached }
  }
  return { status: 'loadingProfile', userId: user.id }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  })
  // The user pressed Log out: the following SIGNED_OUT is not a "session ended" surprise
  const manualRef = useRef(false)
  const inflightRef = useRef<string | null>(null)
  const emailRef = useRef(readStoredUser()?.email ?? '')

  /** Fetch the profile and revalidate the cache. Network errors keep a cached profile silently. */
  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase || inflightRef.current === userId) return
    inflightRef.current = userId
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        setState((s) => {
          if (s.status === 'signedIn' && s.userId === userId) return s // keep the cache
          if (s.status === 'loadingProfile' && s.userId === userId) return { status: 'profileError', userId }
          return s
        })
        return
      }
      if (!data) {
        // The user was deleted or has no profile: end the session on this device
        clearCachedProfile()
        await supabase.auth.signOut({ scope: 'local' })
        setState((s) => (s.status === 'signedOut' ? s : { status: 'signedOut', notice: 'sessionEnded' }))
        return
      }
      const profile: Profile = { ...data, role: data.role === 'admin' ? 'admin' : 'member' }
      writeCachedProfile(profile)
      setState((s) =>
        s.status === 'unconfigured'
          ? s
          : { status: 'signedIn', userId, email: emailRef.current, profile },
      )
    } finally {
      inflightRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    // One subscription. The callback never awaits Supabase calls itself (deadlock risk), it defers them.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
        clearCachedProfile()
        setState((s) => {
          if (s.status === 'signedOut' || s.status === 'unconfigured') return s
          return manualRef.current ? { status: 'signedOut', manual: true } : { status: 'signedOut', notice: 'sessionEnded' }
        })
        return
      }
      if (!session || (event !== 'INITIAL_SESSION' && event !== 'SIGNED_IN')) return // token refresh etc.: no UI change

      emailRef.current = session.user.email ?? emailRef.current
      const userId = session.user.id
      const current = stateRef.current
      // Tab refocus can re-emit SIGNED_IN for the same user: nothing to do
      if (event === 'SIGNED_IN' && current.status === 'signedIn' && current.userId === userId) return
      manualRef.current = false
      if (current.status === 'signedOut') setState({ status: 'loadingProfile', userId })
      setTimeout(() => void loadProfile(userId), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [loadProfile])

  const setProfile = useCallback((profile: Profile) => {
    writeCachedProfile(profile)
    setState((s) => (s.status === 'signedIn' ? { ...s, profile } : s))
  }, [])

  const retryProfile = useCallback(() => {
    const current = stateRef.current
    if (current.status !== 'profileError') return
    setState({ status: 'loadingProfile', userId: current.userId })
    void loadProfile(current.userId)
  }, [loadProfile])

  const logout = useCallback(async () => {
    manualRef.current = true
    clearCachedProfile()
    setState({ status: 'signedOut', manual: true })
    try {
      await supabase?.auth.signOut({ scope: 'local' })
    } catch (error) {
      console.error(error)
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ state, setProfile, retryProfile, logout }),
    [state, setProfile, retryProfile, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
