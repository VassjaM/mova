import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../components/Button'

interface State {
  failed: boolean
}

/** Last line of defence: a crash shows a calm screen with RELOAD instead of an empty black page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" className="px-safe pt-safe pb-safe mx-auto flex min-h-dvh w-full max-w-[var(--column-max)] flex-col items-start justify-center gap-4 bg-bg">
        <h1 className="type-display-s text-text-hi">SOMETHING WENT WRONG</h1>
        <p className="type-body-m text-text-mid">Your saved workouts are safe. Reload to continue.</p>
        <Button variant="primary" size="l" onClick={() => window.location.reload()}>
          RELOAD
        </Button>
      </main>
    )
  }
}
