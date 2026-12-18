import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../../lib/supabase'
import { clearWorkoutCaches, clearWorkoutData } from '../workouts/localData'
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
  // One fetch per user at a time; the token makes the reset in `finally` belong to its own call
  const inflightRef = useRef<{ userId: string; token: symbol } | null>(null)
  const emailRef = useRef(readStoredUser()?.email ?? '')

  /** Fetch the profile and revalidate the cache. Network errors keep a cached profile silently. */
  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase || inflightRef.current?.userId === userId) return
    const token = Symbol()
    inflightRef.current = { userId, token }
    // A response only counts while the app still waits for this very user (a logout or account
    // switch during the request must not be undone by a late answer)
    const isCurrent = () => {
      const s = stateRef.current
      return (s.status === 'loadingProfile' || s.status === 'profileError' || s.status === 'signedIn') && s.userId === userId
    }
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
      if (!isCurrent()) return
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
        (s.status === 'loadingProfile' || s.status === 'profileError' || s.status === 'signedIn') && s.userId === userId
          ? { status: 'signedIn', userId, email: emailRef.current, profile }
          : s,
      )
    } finally {
      if (inflightRef.current?.token === token) inflightRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    // One subscription. The callback never awaits Supabase calls itself (deadlock risk), it defers them.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // INITIAL_SESSION with null is NOT proof of a logout: when the stored token is expired and the
      // refresh fails for network reasons, auth-js keeps the session in storage and reports null.
      // A really ended session (revoked token, deleted user) emits SIGNED_OUT and empties storage.
      const stored = event === 'INITIAL_SESSION' && !session ? readStoredUser() : null
      if (stored) {
        setState((s) => (s.status === 'loadingProfile' ? { status: 'profileError', userId: stored.id } : s))
        return
      }
      if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
        clearCachedProfile()
        // The session ended by itself: draft and queued workouts stay for the same user, caches go (spec 06 §10.4)
        if (!manualRef.current) clearWorkoutCaches()
        if (stateRef.current.status !== 'unconfigured') stateRef.current = { status: 'signedOut' }
        setState((s) => {
          if (s.status === 'signedOut' || s.status === 'unconfigured') return s
          return manualRef.current ? { status: 'signedOut', manual: true } : { status: 'signedOut', notice: 'sessionEnded' }
        })
        return
      }
      if (!session) return
      if (event === 'TOKEN_REFRESHED') {
        // The network is back after an offline start: recover without a reload
        const waiting = stateRef.current
        if (waiting.status === 'profileError' || waiting.status === 'loadingProfile') {
          setTimeout(() => void loadProfile(session.user.id), 0)
        }
        return
      }
      if (event !== 'INITIAL_SESSION' && event !== 'SIGNED_IN') return // USER_UPDATED etc.: no UI change

      emailRef.current = session.user.email ?? emailRef.current
      const userId = session.user.id
      const current = stateRef.current
      // Tab refocus can re-emit SIGNED_IN for the same user: nothing to do
      if (event === 'SIGNED_IN' && current.status === 'signedIn' && current.userId === userId) return
      manualRef.current = false
      if (current.status === 'signedOut') {
        // The ref is set at once: the profile response is checked against it before the next render
        stateRef.current = { status: 'loadingProfile', userId }
        setState(stateRef.current)
      }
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
    stateRef.current = { status: 'loadingProfile', userId: current.userId }
    setState(stateRef.current)
    void loadProfile(current.userId)
  }, [loadProfile])

  const logout = useCallback(async () => {
    const current = stateRef.current
    manualRef.current = true
    clearCachedProfile()
    // A manual logout deletes this user's local workout data (the Profile sheet asked first)
    if (current.status === 'signedIn') clearWorkoutData(current.userId)
    else clearWorkoutCaches()
    stateRef.current = { status: 'signedOut', manual: true }
    setState(stateRef.current)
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
