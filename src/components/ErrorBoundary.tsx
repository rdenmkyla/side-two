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
      <div className="shell shell-collection">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <section className="error-view">
            <h1 className="error-title">Terjadi kesalahan</h1>
            <p className="error-text" role="alert">
              Side Two gagal memuat halaman ini. Coba muat ulang aplikasi.
            </p>
            <div className="stack-actions">
              <button className="btn btn-primary" type="button" onClick={this.reload}>
                Muat ulang
              </button>
            </div>
          </section>
        </main>
        <footer className="footer">Data dari Spotify dan Deezer.</footer>
      </div>
    )
  }
}
