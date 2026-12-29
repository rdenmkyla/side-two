import { useEffect, useRef, useState } from 'react'
import { AuthError, completeLogin } from '../lib/spotifyAuth'

type Props = {
  onDone: () => void
}

function getCallbackError(): string | null {
  const params = new URLSearchParams(window.location.search)
  const oauthError = params.get('error')
  if (oauthError) {
    return oauthError === 'access_denied'
      ? 'Akses ke Spotify dibatalkan. Side Two memerlukan izin membaca artis teratas Anda.'
      : 'Spotify menolak permintaan masuk. Silakan coba lagi.'
  }
  if (!params.get('code') || !params.get('state')) {
    return 'Parameter login tidak lengkap. Silakan ulangi proses masuk.'
  }
  return null
}

export function CallbackPage({ onDone }: Props) {
  const [error, setError] = useState<string | null>(() => getCallbackError())
  const started = useRef(false)

  useEffect(() => {
    if (started.current || getCallbackError() !== null) return
    started.current = true

    const params = new URLSearchParams(window.location.search)
    const code = params.get('code') ?? ''
    const state = params.get('state') ?? ''

    completeLogin(code, state)
      .then(onDone)
      .catch((err: unknown) => {
        setError(err instanceof AuthError ? err.message : 'Terjadi kesalahan saat masuk. Silakan coba lagi.')
      })
  }, [onDone])

  return (
    <div className="page">
      <header className="site-header">
        <span className="brand">Side Two</span>
      </header>
      <main className="main">
        <section className="panel">
          {error ? (
            <>
              <p className="eyebrow">Gagal masuk</p>
              <h1 className="title">Tidak dapat terhubung ke Spotify</h1>
              <p className="error" role="alert">
                {error}
              </p>
              <a className="btn btn-primary" href="/">
                Kembali ke beranda
              </a>
            </>
          ) : (
            <>
              <p className="eyebrow">Memproses</p>
              <h1 className="title">Menghubungkan ke Spotify...</h1>
              <p className="muted">Mohon tunggu sebentar.</p>
            </>
          )}
        </section>
      </main>
      <footer className="footer">Data dari Spotify dan Last.fm.</footer>
    </div>
  )
}
