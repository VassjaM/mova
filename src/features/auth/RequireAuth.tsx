import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { NotConfiguredScreen, ProfileErrorScreen } from './GateScreens'
import { useAuth } from './useAuth'

/** Gate for everything behind the login (spec 05 §4.1, §4.3). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const location = useLocation()

  switch (state.status) {
    case 'unconfigured':
      return <NotConfiguredScreen />
    case 'signedOut': {
      // Plain /today (bookmark, no log out, no ended session) shows the start page (spec 11 §3.2)
      if (location.pathname.replace(/\/$/, '') === '/today' && !state.manual && !state.notice) return <Navigate to="/" replace />
      // After a deliberate log out there is nothing to come back to; /today is the default target anyway
      const path = location.pathname + location.search
      const next = state.manual || location.pathname === '/today' ? '' : `?next=${encodeURIComponent(path)}`
      return <Navigate to={`/login${next}`} replace />
    }
    case 'loadingProfile':
      return null // the splash stays up (spec 05 §4.3)
    case 'profileError':
      return <ProfileErrorScreen />
    case 'signedIn':
      return children
  }
}
