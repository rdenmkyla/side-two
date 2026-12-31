import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Brand } from './Brand'

type Props = { children: ReactNode }
type State = { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Side Two render error', error, info.componentStack)
  }

  private reload = () => {
    window.location.href = '/'
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <div className="empty" role="alert">
            <h1 className="empty-title">Something Went Wrong</h1>
            <p className="empty-text">Side Two could not open this page. Please reload the application.</p>
            <button className="btn btn-primary" type="button" onClick={this.reload}>
              Reload
            </button>
          </div>
        </main>
      </div>
    )
  }
}