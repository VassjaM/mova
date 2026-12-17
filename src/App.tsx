import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './app/AppShell'
import { AuthProvider } from './features/auth/AuthProvider'
import { ConfigGate } from './features/auth/GateScreens'
import LoginPage from './features/auth/LoginPage'
import { RequireAuth } from './features/auth/RequireAuth'
import SignupPage from './features/auth/SignupPage'

// Separate chunk: the styleguide never grows the main bundle
const StyleguidePage = lazy(() => import('./features/dev-ui/StyleguidePage'))

/** Routes (spec 02 §2.1, spec 05 §4.1). /login, /signup and /dev/ui live outside the shell: no pager, no bar. */
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        {/* One static grain layer over everything (the sheet adds its own, see SheetShell) */}
        <div className="grain" aria-hidden="true" />
        <Routes>
          <Route
            path="/dev/ui"
            element={
              <Suspense fallback={null}>
                <StyleguidePage />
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
