import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './app/AppShell'
import { AuthProvider } from './features/auth/AuthProvider'
import { ConfigGate } from './features/auth/GateScreens'
import LoginPage from './features/auth/LoginPage'
import { RequireAuth } from './features/auth/RequireAuth'
import SignupPage from './features/auth/SignupPage'
import { OutboxSync } from './features/workouts/OutboxSync'
import SummaryPage from './features/workouts/SummaryPage'
import WorkoutPage from './features/workouts/WorkoutPage'

// Separate chunk: the styleguide never grows the main bundle
const StyleguidePage = lazy(() => import('./features/dev-ui/StyleguidePage'))
// Wrapped never grows the main bundle (spec 09 §3)
const WrappedPreviewPage = lazy(() => import('./features/wrapped/WrappedPreviewPage'))

/** Routes (spec 02 §2.1, spec 05 §4.1). /login, /signup and /dev/ui live outside the shell: no pager, no bar. */
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* One static grain layer over everything (the sheet adds its own, see SheetShell) */}
        <div className="grain" aria-hidden="true" />
        <OutboxSync />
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
          <Route path="/" element={<Navigate to="/today" replace />} />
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
