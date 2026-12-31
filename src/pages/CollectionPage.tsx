import { useEffect, useRef, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconClose } from '../components/Icons'
import type { CatalogAlbum } from '../lib/catalog'
import { AuthError, hasStoredSession, logout } from '../lib/spotifyAuth'
import { haptic, showToast } from '../lib/toast'
import { getAlbums } from '../lib/spotifyApi'
import { readLibrary, readSavedItems, rememberSavedAlbum, forgetSavedAlbum, toggleSaved } from '../lib/storage'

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
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [swipeState, setSwipeState] = useState<{ id: string; x: number } | null>(null)
  const swipeStartRef = useRef<{ id: string; x: number; y: number } | null>(null)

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

  function handleRemove(album: CatalogAlbum) {
    toggleSaved(album.id)
    forgetSavedAlbum(album.id)
    setSavedItems(readSavedItems())
    setIds(readLibrary().saved)
    haptic(8)
    showToast('Dihapus dari koleksi', {
      actionLabel: 'Urungkan',
      onAction: () => {
        toggleSaved(album.id)
        rememberSavedAlbum(album)
        setSavedItems(readSavedItems())
        setIds(readLibrary().saved)
      },
    })
  }

  function handleSwipeStart(id: string, x: number, y: number) {
    swipeStartRef.current = { id, x, y }
  }

  function handleSwipeMove(id: string, x: number, y: number) {
    const start = swipeStartRef.current
    if (!start || start.id !== id) return
    const dx = x - start.x
    const dy = y - start.y
    if (Math.abs(dx) < Math.abs(dy)) return
    if (dx < 0) setSwipeState({ id, x: Math.max(-96, dx) })
    else setSwipeState(null)
  }

  function handleSwipeEnd(album: CatalogAlbum) {
    const state = swipeState
    swipeStartRef.current = null
    setSwipeState(null)
    if (state && state.id === album.id && state.x < -58) handleRemove(album)
  }

  function handleDetailSave(album: CatalogAlbum) {
    const wasSaved = ids.includes(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    setSavedItems(readSavedItems())
    setIds(readLibrary().saved)
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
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
          <p className="eyebrow">Tersimpan</p>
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
                return (
                  <li
                    className={`saved-item${swipeState?.id === album.id ? ' saved-item-swiping' : ''}`}
                    key={album.id}
                    style={swipeState?.id === album.id ? { transform: `translateX(${swipeState.x}px)` } : undefined}
                    onTouchStart={(event) => handleSwipeStart(album.id, event.touches[0].clientX, event.touches[0].clientY)}
                    onTouchMove={(event) => handleSwipeMove(album.id, event.touches[0].clientX, event.touches[0].clientY)}
                    onTouchEnd={() => handleSwipeEnd(album)}
                    onTouchCancel={() => { swipeStartRef.current = null; setSwipeState(null) }}
                  >
                    <button
                      className="saved-main"
                      type="button"
                      onClick={() => setDetailAlbum(album)}
                      aria-label={`Lihat detail ${album.title} oleh ${artistLine}`}
                    >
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
                    </button>
                    <button
                      className="saved-remove"
                      type="button"
                      onClick={() => handleRemove(album)}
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

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          queued={ids.includes(detailAlbum.id)}
          heard={false}
          onClose={() => setDetailAlbum(null)}
          onSave={() => handleDetailSave(detailAlbum)}
          onHeard={() => handleDetailSave(detailAlbum)}
        />
      )}
    </div>
  )
}
