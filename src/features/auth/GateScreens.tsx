import { useEffect, type ReactNode } from 'react'
import { markAppReady } from '../../app/splash'
import { Button } from '../../components/Button'
import { useAuth } from './useAuth'

function GateLayout({ children }: { children: ReactNode }) {
  // The splash must leave on these screens too (spec 05 §4.3)
  useEffect(() => {
    document.title = 'MOVA'
    markAppReady()
  }, [])
  return (
    <main className="px-safe pt-safe pb-safe mx-auto flex min-h-svh w-full max-w-[var(--column-max)] flex-col justify-center gap-[var(--section-gap)]">
      <p className="type-label text-text-mid">MOVA</p>
      {children}
    </main>
  )
}

/** Shown when the Supabase env vars are missing (spec 05 §9.10). */
export function NotConfiguredScreen() {
  return (
    <GateLayout>
      <h1 className="type-title-l text-text-hi">MOVA isn&apos;t connected to its server.</h1>
      <p className="type-body-s text-text-low">Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p>
    </GateLayout>
  )
}

/** The profile could not be loaded and there is no cache (spec 05 §9.10). */
export function ProfileErrorScreen() {
  const { retryProfile, logout } = useAuth()
  return (
    <GateLayout>
      <h1 className="type-title-l text-text-hi">Couldn&apos;t load your profile.</h1>
      <div className="flex flex-col gap-3">
        <Button size="l" className="w-full" onClick={retryProfile}>
          TRY AGAIN
        </Button>
        <Button variant="secondary" size="l" className="w-full" onClick={() => void logout()}>
          LOG OUT
        </Button>
      </div>
    </GateLayout>
  )
}

/** Public pages need a configured client; otherwise they show the "Not configured" screen. */
export function ConfigGate({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  return state.status === 'unconfigured' ? <NotConfiguredScreen /> : children
}
