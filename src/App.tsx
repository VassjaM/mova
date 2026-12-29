import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './app/AppShell'
import { FocusFlowPrefetch } from './app/FocusFlowPrefetch'
import { lazyRoute } from './app/lazyRoute'
import { AuthProvider } from './features/auth/AuthProvider'
import { ConfigGate } from './features/auth/GateScreens'
import { RequireAuth } from './features/auth/RequireAuth'
import { SignedOutOnly } from './features/auth/SignedOutOnly'
import { OutboxSync } from './features/workouts/OutboxSync'
import { WrappedPurge } from './features/wrapped/WrappedPurge'

// Separate chunk: the styleguide never grows the main bundle
// Focus Flow (workout + summary) and the signed-out pages: one chunk each, see spec 10 §3.3
const WorkoutPage = lazyRoute(() => import('./features/workouts/focusFlow').then((m) => ({ default: m.WorkoutPage })))
const SummaryPage = lazyRoute(() => import('./features/workouts/focusFlow').then((m) => ({ default: m.SummaryPage })))
const LandingPage = lazyRoute(() => import('./features/auth/authPages').then((m) => ({ default: m.LandingPage })))
const LoginPage = lazyRoute(() => import('./features/auth/authPages').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazyRoute(() => import('./features/auth/authPages').then((m) => ({ default: m.SignupPage })))

// Public showcase with made-up data: its own chunk (spec 20)
const ShowcasePage = lazyRoute(() => import('./features/showcase/ShowcasePage'))

const StyleguidePage = lazy(() => import('./features/dev-ui/StyleguidePage'))
// Wrapped never grows the main bundle (spec 09 §3)
const WrappedPreviewPage = lazy(() => import('./features/wrapped/WrappedPreviewPage'))
const WrappedPage = lazy(() => import('./features/wrapped/WrappedPage'))

/** Routes (spec 02 §2.1, spec 05 §4.1). /login, /signup and /dev/ui live outside the shell: no pager, no bar. */
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* One static grain layer over everything (the sheet adds its own, see SheetShell) */}
        <div className="grain" aria-hidden="true" />
        <OutboxSync />
        <WrappedPurge />
        <FocusFlowPrefetch />
        <Routes>
          <Route
            path="/dev/ui"
            element={
              <Suspense fallback={null}>
                <StyleguidePage />
              </Suspense>
            }
          />
          {/* Fake data only, no login, outside the shell (spec 09 §3) */}
          <Route
            path="/wrapped/preview"
            element={
              <Suspense fallback={null}>
                <WrappedPreviewPage />
              </Suspense>
            }
          />
          {/* The real Wrapped: no year in the URL, any other /wrapped/... goes back here (spec 09 §3) */}
          <Route
            path="/wrapped"
            element={
              <RequireAuth>
                <Suspense fallback={null}>
                  <WrappedPage />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route path="/wrapped/*" element={<Navigate to="/wrapped" replace />} />
          <Route
            path="/login"
            element={
              <ConfigGate>
                <LoginPage />
              </ConfigGate>
            }
          />
          <Route
            path="/signup"
            element={
              <ConfigGate>
                <SignupPage />
              </ConfigGate>
            }
          />
          {/* The focus flow owns the whole screen: outside the shell, no pager, no bar (spec 06 §3.1) */}
          <Route
            path="/workout/summary"
            element={
              <RequireAuth>
                <SummaryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/workout/*"
            element={
              <RequireAuth>
                <WorkoutPage />
              </RequireAuth>
            }
          />
          {/* Open to everyone, signed in or not, outside the shell (spec 20) */}
          <Route path="/showcase" element={<ShowcasePage />} />
          <Route path="/showcase/*" element={<Navigate to="/showcase" replace />} />
          {/* Start page for signed-out visitors; signed in, / still goes to Today (spec 11 §3) */}
          <Route
            path="/"
            element={
              <SignedOutOnly>
                <LandingPage />
              </SignedOutOnly>
            }
          />
          <Route
            path="/:tab/*"
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
