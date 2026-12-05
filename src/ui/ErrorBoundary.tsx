import { Component, type ReactNode } from 'react'
import { ru } from '@/i18n/ru'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <div className="max-w-sm text-center">
          <p className="font-display text-2xl">{ru.errors.boundary}</p>
          <button
            type="button"
            className="mt-6 rounded-full bg-sun px-5 py-3 text-sunink"
            onClick={() => window.location.reload()}
          >
            {ru.errors.reload}
          </button>
        </div>
      </div>
    )
  }
}
