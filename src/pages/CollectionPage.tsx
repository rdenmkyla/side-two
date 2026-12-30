import { useEffect, useState } from 'react'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconClose } from '../components/Icons'
import { DeezerError } from '../lib/deezer'
import type { SpotifyAlbum } from '../lib/recommend'
import { AuthError, hasStoredSession, logout } from '../lib/spotifyAuth'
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
  const [loggedIn] = useState<boolean>(() => hasStoredSession())
  const [ids, setIds] = useState<string[]>(() => readLibrary().saved)
  const [albums, setAlbums] = useState<SpotifyAlbum[] | null>(() => (readLibrary().saved.length === 0 ? [] : null))
  const [loading, setLoading] = useState<boolean>(() => hasStoredSession() && readLibrary().saved.length > 0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ids.length === 0 || !loggedIn) return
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
  }, [ids, loggedIn])

  function handleRemove(id: string) {
    const next = toggleSaved(id)
    setAlbums((current) => (current ? current.filter((album) => album.id !== id) : current))
    setIds(next.saved)
  }

  function handleLogout() {
    logout()
    onBack()
  }

  const count = albums?.length ?? ids.length

  return (
    <div className="shell shell-collection">
      <header className="topbar">
        <Brand />
        <button className="topbar-link" type="button" onClick={onBack}>
          Beranda
        </button>
      </header>

      <main className="main">
        <section className="collection">
          <h1 className="page-title">Koleksi</h1>
          <p className="page-sub">{count > 0 ? `${count} album tersimpan` : 'Album yang Anda simpan.'}</p>

          {!loggedIn && (
            <div className="empty">
              <p className="empty-title">Masuk untuk melihat koleksi</p>
              <p className="empty-text">Album yang Anda simpan di Side Two tersimpan di perangkat ini setelah masuk dengan Spotify.</p>
              <button className="btn btn-dark" type="button" onClick={onBack}>
                Masuk dengan Spotify
              </button>
            </div>
          )}

          {loggedIn && error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}

          {loggedIn && loading && (
            <ul className="collection-list" aria-label="Memuat album">
              {[0, 1, 2].map((item) => (
                <li className="collection-item collection-item-skeleton" key={item} aria-hidden="true">
                  <span className="skeleton collection-skeleton-cover" />
                  <span className="collection-body">
                    <span className="skeleton collection-skeleton-line" />
                    <span className="skeleton collection-skeleton-line collection-skeleton-line-short" />
                  </span>
                </li>
              ))}
            </ul>
          )}

          {loggedIn && !loading && !error && albums && albums.length > 0 && (
            <ul className="collection-list">
              {albums.map((album) => {
                const artistLine = album.artists.join(', ')
                return (
                  <li className="collection-item" key={album.id}>
                    <a
                      className="collection-main"
                      href={album.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka ${album.title} oleh ${artistLine} di Spotify`}
                    >
                      {album.coverUrl ? (
                        <img className="collection-cover" src={album.coverUrl} alt="" width={56} height={56} />
                      ) : (
                        <div className="collection-cover collection-cover-empty" aria-hidden="true" />
                      )}
                      <span className="collection-body">
                        <span className="collection-title">{album.title}</span>
                        <span className="collection-meta">
                          {[artistLine, album.year].filter((value): value is string => Boolean(value)).join(' · ')}
                        </span>
                      </span>
                      <IconArrowUpRight size={16} />
                    </a>
                    <button
                      className="collection-remove"
                      type="button"
                      onClick={() => handleRemove(album.id)}
                      aria-label={`Hapus ${album.title} dari koleksi`}
                      title="Hapus dari koleksi"
                    >
                      <IconClose size={16} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {loggedIn && !loading && !error && albums && albums.length === 0 && (
            <div className="empty">
              <p className="empty-title">Belum ada album tersimpan</p>
              <p className="empty-text">Tekan ikon simpan di kanan atas saat sebuah album muncul.</p>
              <button className="btn btn-dark" type="button" onClick={onBack}>
                Cari album
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        {loggedIn && (
          <>
            <button className="footer-link" type="button" onClick={handleLogout}>
              Keluar dari Spotify
            </button>
            <span className="footer-sep" aria-hidden="true">
              ·
            </span>
          </>
        )}
        Data dari Spotify dan Deezer.
      </footer>
    </div>
  )
}
