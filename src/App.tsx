import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './app/AppShell'

// Separate chunk: the styleguide never grows the main bundle
const StyleguidePage = lazy(() => import('./features/dev-ui/StyleguidePage'))

/** Routes (spec 02 §2.1). /dev/ui lives outside the shell: no pager, no bar. */
function App() {
  return (
    <BrowserRouter>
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
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/:tab/*" element={<AppShell />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
