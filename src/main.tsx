import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.tsx'
import { ErrorBoundary } from './app/ErrorBoundary'
import { startTracking } from './app/scrollMemory'
import { installPopProbe } from './app/historyTransition'

// MOVA restores per-tab scroll positions itself, never the browser (spec 02 §2.4)
history.scrollRestoration = 'manual'
startTracking()

// Before React renders, so it runs ahead of React Router's popstate listener
installPopProbe()

// iOS Safari only applies :active when a touch listener exists (spec 01 §8)
document.addEventListener('touchstart', () => {}, { passive: true })

// Input modality: focus restored by code (e.g. after a sheet closes) matches :focus-visible
// even after a tap or click. Remember how the user interacted last, so CSS can hide the ring
// for pointer users while keyboard users keep it.
const root = document.documentElement
root.dataset.input = 'pointer'
document.addEventListener('pointerdown', () => (root.dataset.input = 'pointer'), { capture: true, passive: true })
document.addEventListener(
  'keydown',
  (event) => {
    if (!event.metaKey && !event.ctrlKey && !event.altKey) root.dataset.input = 'keyboard'
  },
  { capture: true, passive: true },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
