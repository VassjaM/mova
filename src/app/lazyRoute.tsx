import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react'
import { ChunkError } from './ChunkError'

type Loader = () => Promise<{ default: ComponentType }>

interface BoundaryProps {
  children: ReactNode
  onRetry: () => void
}

/** Catches only a failed chunk import; shows a calm inline state instead of the crash screen (spec 10 §3.4). */
class ChunkBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="px-safe pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-[var(--column-max)] flex-col justify-center bg-bg">
        <ChunkError onRetry={this.props.onRetry} />
      </main>
    )
  }
}

/**
 * Lazy route component with a chunk-error state. React.lazy caches a rejected import for good,
 * so TRY AGAIN builds a fresh lazy component and remounts the boundary.
 */
export function lazyRoute(load: Loader): ComponentType {
  let Inner = lazy(load)
  return function LazyRoute() {
    const [attempt, setAttempt] = useState(0)
    const retry = () => {
      Inner = lazy(load)
      setAttempt((n) => n + 1)
    }
    return (
      <ChunkBoundary key={attempt} onRetry={retry}>
        <Suspense fallback={null}>
          <Inner />
        </Suspense>
      </ChunkBoundary>
    )
  }
}
