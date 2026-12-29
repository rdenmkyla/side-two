import { useEffect, useState } from 'react'
import { DeezerError } from '../lib/deezer'
import type { SpotifyAlbum } from '../lib/recommend'
import { AuthError, hasStoredSession } from '../lib/spotifyAuth'
import { getAlbums } from '../lib/spotifyApi'
import { readLibrary, toggleSaved } from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError || err instanceof DeezerError) {
    return err.message
  }
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

type Props = {
  onBack: () => void
}

export function CollectionPage({ onBack }: Props) {
  const [ids, setIds] = useState<string[]>(() => readLibrary().saved)
  const [albums, setAlbums] = useState<SpotifyAlbum[] | null>(() => (readLibrary().saved.length === 0 ? [] : null))
  const [loading, setLoading] = useState<boolean>(() => hasStoredSession() && readLibrary().saved.length > 0)
  const [error, setError] = useState<string | null>(() => (hasStoredSession() ? null : 'Silakan masuk dengan Spotify terlebih dahulu.'))

  useEffect(() => {
    if (ids.length === 0 || !hasStoredSession()) return
    let cancelled = false

    getAlbums(ids)
      .then((result) => {
        if (cancelled) return
        setAlbums(result)
        setLoading(false)
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setAlbums(null)
        setLoading(false)
        setError(describeError(err))
      })

    return () => {
      cancelled = true
    }
  }, [ids])

  function handleRemove(id: string) {
    const next = toggleSaved(id)
    setAlbums((current) => (current ? current.filter((album) => album.id !== id) : current))
    setIds(next.saved)
  }

  return (
    <div className="page">
      <header className="site-header">
        <div className="brand-row">
          <span className="brand">Side Two</span>
          <button className="nav-link" type="button" onClick={onBack}>
            Beranda
          </button>
        </div>
        <span className="brand-tag">Album yang Anda simpan.</span>
      </header>

      <main className="main">
        <section className="panel">
          <p className="eyebrow">Koleksi</p>
          <h1 className="title">Album tersimpan</h1>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          {loading && <p className="muted">Memuat album...</p>}

          {!loading && !error && albums && albums.length > 0 && (
            <ul className="collection-list">
              {albums.map((album) => {
                const artistLine = album.artists.join(', ')
                return (
                  <li className="collection-item" key={album.id}>
                    {album.coverUrl ? (
                      <img
                        className="collection-cover"
                        src={album.coverUrl}
                        alt={`Sampul ${album.title} oleh ${artistLine}`}
                        width={64}
                        height={64}
                      />
                    ) : (
                      <div className="collection-cover collection-cover-empty" aria-hidden="true" />
                    )}
                    <div className="collection-body">
                      <p className="collection-title">{album.title}</p>
                      <p className="collection-meta">
                        {[artistLine, album.year].filter((value): value is string => Boolean(value)).join(' · ')}
                      </p>
                      <div className="collection-actions">
                        <a
                          className="collection-link"
                          href={album.spotifyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Buka di Spotify
                        </a>
                        <button className="collection-remove" type="button" onClick={() => handleRemove(album.id)}>
                          Hapus
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {!loading && !error && albums && albums.length === 0 && (
            <p className="muted">Belum ada album tersimpan. Simpan album dari rekomendasi untuk melihatnya di sini.</p>
          )}
        </section>
      </main>

      <footer className="footer">Data dari Spotify dan Deezer.</footer>
    </div>
  )
}