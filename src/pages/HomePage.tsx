import { useEffect, useState } from 'react'
import { AuthError, hasStoredSession, isSpotifyConfigured, logout, startLogin } from '../lib/spotifyAuth'
import { getTopArtists, type SpotifyArtist } from '../lib/spotifyApi'

function pickImage(images: SpotifyArtist['images']): string | null {
  if (!images || images.length === 0) return null
  return images[2]?.url ?? images[1]?.url ?? images[0]?.url ?? null
}

export function HomePage() {
  const [loggedIn, setLoggedIn] = useState<boolean>(() => hasStoredSession())
  const [artists, setArtists] = useState<SpotifyArtist[] | null>(null)
  const [loading, setLoading] = useState<boolean>(() => hasStoredSession())
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false

    getTopArtists(10)
      .then((result) => {
        if (cancelled) return
        setArtists(result)
        setError(null)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setArtists(null)
        if (err instanceof AuthError) {
          setError(err.message)
          if (err.code === 'NOT_LOGGED_IN' || err.code === 'SESSION_EXPIRED') {
            setLoggedIn(false)
          }
        } else {
          setError('Terjadi kesalahan. Silakan coba lagi.')
        }
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [loggedIn, reloadKey])

  async function handleLogin() {
    setError(null)
    try {
      await startLogin()
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Tidak dapat memulai proses masuk.')
    }
  }

  function handleReload() {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }

  function handleLogout() {
    logout()
    setLoggedIn(false)
    setArtists(null)
    setLoading(false)
    setError(null)
  }

  return (
    <div className="page">
      <header className="site-header">
        <span className="brand">Side Two</span>
        <span className="brand-tag">Your taste, one layer deeper.</span>
      </header>

      <main className="main">
        {!loggedIn ? (
          <section className="panel">
            <p className="eyebrow">Mulai</p>
            <h1 className="title">Satu album, satu langkah lebih dalam.</h1>
            <p className="lead">
              Masuk dengan Spotify. Side Two membaca artis yang sering Anda dengarkan, lalu memilihkan satu album.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => void handleLogin()}>
              Masuk dengan Spotify
            </button>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {!isSpotifyConfigured() && (
              <p className="hint">
                VITE_SPOTIFY_CLIENT_ID belum diatur. Salin .env.example menjadi .env, lalu isi Client ID dari Spotify
                Developer Dashboard.
              </p>
            )}
          </section>
        ) : (
          <section className="panel">
            <p className="eyebrow">Terhubung ke Spotify</p>
            <h1 className="title">Artis yang sering Anda dengarkan</h1>

            {loading && <p className="muted">Memuat...</p>}

            {!loading && error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            {!loading && !error && artists && artists.length === 0 && (
              <p className="muted">Belum ada data artis. Dengarkan beberapa lagu di Spotify, lalu muat ulang.</p>
            )}

            {artists && artists.length > 0 && (
              <ol className="artist-list">
                {artists.map((artist, index) => {
                  const image = pickImage(artist.images)
                  return (
                    <li key={artist.id} className="artist-item">
                      <span className="artist-index">{String(index + 1).padStart(2, '0')}</span>
                      {image ? (
                        <img className="artist-thumb" src={image} alt="" width={40} height={40} loading="lazy" />
                      ) : (
                        <span className="artist-thumb artist-thumb-empty" aria-hidden="true" />
                      )}
                      <span className="artist-name">{artist.name}</span>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className="actions">
              <button className="btn btn-secondary" type="button" onClick={handleReload} disabled={loading}>
                Muat ulang
              </button>
              <button className="btn btn-text" type="button" onClick={handleLogout}>
                Keluar
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">Data dari Spotify dan Last.fm.</footer>
    </div>
  )
}
