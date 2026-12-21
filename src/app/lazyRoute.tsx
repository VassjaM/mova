import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from 'react'
import { ChunkError } from './ChunkError'

type Loader = () => Promise<{ default: ComponentType }>

interface BoundaryProps {
  children: ReactNode
  onRetry: () => void
}

/** Marks a failed import, so the boundary can tell it from a real render bug. */
class ChunkLoadError extends Error {}

/** Catches only a failed chunk import; every other error goes on to the crash screen (spec 10 §3.4). */
class ChunkBoundary extends Component<BoundaryProps, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error(error)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    // A real bug in the page: let the outer ErrorBoundary show its own screen
    if (!(error instanceof ChunkLoadError)) throw error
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
  const guarded: Loader = () =>
    load().catch((cause: unknown) => {
      throw new ChunkLoadError('chunk failed to load', { cause })
    })
  let Inner = lazy(guarded)
  return function LazyRoute() {
    const [attempt, setAttempt] = useState(0)
    const retry = () => {
      Inner = lazy(guarded)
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
