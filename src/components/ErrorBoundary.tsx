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

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <div className="state-card" role="alert">
            <h1>Terjadi kesalahan</h1>
            <p>Side Two gagal membuka halaman ini. Coba muat ulang.</p>
            <button className="btn btn-primary" type="button" onClick={() => (window.location.href = '/')}>
              Muat ulang
            </button>
          </div>
        </main>
      </div>
    )
  }
}