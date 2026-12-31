import { useEffect, useRef, useState } from 'react'
import { Brand } from '../components/Brand'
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
    <div className="shell shell-collection shell-center">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main">
        <section className="callback">
          {error ? (
            <>
              <h1 className="callback-title">Gagal terhubung</h1>
              <p className="notice" role="alert">
                {error}
              </p>
              <a className="btn btn-primary" href="/">
                Kembali ke Hari ini
              </a>
            </>
          ) : (
            <>
              <span className="spinner spinner-lg" aria-hidden="true" />
              <h1 className="callback-title">Menghubungkan ke Spotify…</h1>
              <p className="callback-text">Mohon tunggu sebentar.</p>
            </>
          )}
        </section>
      </main>

      <footer className="footer">Data dari Spotify dan Deezer.</footer>
    </div>
  )
}