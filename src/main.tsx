import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.tsx'
import { startTracking } from './app/scrollMemory'
import { installPopProbe } from './app/historyTransition'

// MOVA restores per-tab scroll positions itself, never the browser (spec 02 §2.4)
history.scrollRestoration = 'manual'
startTracking()

// Before React renders, so it runs ahead of React Router's popstate listener
installPopProbe()

// iOS Safari only applies :active when a touch listener exists (spec 01 §8)
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
