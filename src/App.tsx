import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'

// Separate chunk: the styleguide never grows the main bundle
const StyleguidePage = lazy(() => import('./features/dev-ui/StyleguidePage'))

/** Phase 0 placeholder: proves that Tailwind, design tokens and fonts work. */
function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2">
      <h1 className="type-display-hero text-text-hi">MOVA</h1>
      <p className="type-body-m text-text-mid">Foundation ready.</p>
    </main>
  )
}

/** Minimal router (phase 1). Real navigation comes with phase 2. */
function App() {
  return (
    <BrowserRouter>
      {/* One static grain layer over everything (the sheet adds its own, see SheetShell) */}
      <div className="grain" aria-hidden="true" />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/dev/ui"
          element={
            <Suspense fallback={null}>
              <StyleguidePage />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
