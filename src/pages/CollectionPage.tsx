import { useEffect, useState } from 'react'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconClose } from '../components/Icons'
import type { CatalogAlbum } from '../lib/catalog'
import { AuthError, hasStoredSession, logout } from '../lib/spotifyAuth'
import { haptic, showToast } from '../lib/toast'
import { getAlbums } from '../lib/spotifyApi'
import { readLibrary, readSavedItems, forgetSavedAlbum, toggleSaved } from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError) return err.message
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

type Props = {
  onBack: () => void
}

export function CollectionPage({ onBack }: Props) {
  const [loggedIn] = useState<boolean>(() => hasStoredSession())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [ids, setIds] = useState<string[]>(() => readLibrary().saved)
  const [loading, setLoading] = useState(() => hasStoredSession() && readLibrary().saved.some((id) => id.startsWith('sp:')))
  const [error, setError] = useState<string | null>(null)
  const [resolved, setResolved] = useState<Record<string, CatalogAlbum>>({})

  useEffect(() => {
    if (ids.length === 0) return
    const spotifyIds = ids.filter((id) => id.startsWith('sp:')).map((id) => id.slice(3))
    if (!loggedIn || spotifyIds.length === 0) return
    let cancelled = false
    getAlbums(spotifyIds)
      .then((albums) => {
        if (cancelled) return
        const map: Record<string, CatalogAlbum> = {}
        for (const album of albums) {
          map[`sp:${album.id}`] = {
            id: `sp:${album.id}`,
            deezerId: null,
            title: album.title,
            artists: album.artists,
            year: album.year,
            genre: album.genre,
            kind: 'album',
            coverUrl: album.coverUrl,
            spotifyUrl: album.spotifyUrl,
            spotifyId: album.id,
          }
        }
        setResolved(map)
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(describeError(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [ids, loggedIn])

  function handleRemove(id: string) {
    toggleSaved(id)
    forgetSavedAlbum(id)
    setSavedItems(readSavedItems())
    setIds(readLibrary().saved)
    haptic(8)
    showToast('Dihapus dari koleksi')
  }

  function handleLogout() {
    logout()
    onBack()
  }

  const items = savedItems.map((item) => resolved[item.id] ?? item)
  const count = items.length

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        {loggedIn && (
          <button className="topbar-link" type="button" onClick={handleLogout}>
            Keluar
          </button>
        )}
      </header>

      <main className="main collection">
        <section className="collection">
          <p className="eyebrow">Koleksi</p>
          <h1 className="page-title page-title-left">Koleksi</h1>
          {count > 0 && <p className="page-sub page-sub-left">{count} album tersimpan</p>}

          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}

          {loading && <p className="muted">Memuat koleksi…</p>}

          {items.length > 0 && (
            <ul className="saved-list">
              {items.map((album) => {
                const artistLine = album.artists.join(', ')
                const href = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`
                return (
                  <li className="saved-item" key={album.id}>
                    <a className="saved-main" href={href} target="_blank" rel="noopener noreferrer">
                      {album.coverUrl ? (
                        <img className="saved-cover" src={album.coverUrl} alt="" width={56} height={56} loading="lazy" />
                      ) : (
                        <span className="saved-cover saved-cover-empty" aria-hidden="true" />
                      )}
                      <span className="saved-body">
                        <span className="saved-title">{album.title}</span>
                        <span className="saved-meta">
                          {[artistLine, album.year, album.kind === 'ep' ? 'EP' : 'Album'].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <IconArrowUpRight size={16} />
                    </a>
                    <button
                      className="saved-remove"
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

          {!loading && !error && items.length === 0 && (
            <div className="empty">
              <p className="empty-title">Belum ada album tersimpan</p>
              <p className="empty-text">Simpan dari Beranda atau Jelajah.</p>
              <button className="btn btn-primary btn-small" type="button" onClick={onBack}>
                Ke Beranda
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <button className="text-btn" type="button" onClick={() => window.location.reload()}>
          Muat ulang aplikasi
        </button>
      </footer>
    </div>
  )
}
