import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconBookmark, IconNote, IconRefresh } from '../components/Icons'
import { getArtistTopAlbums, getGenreTopAlbums, getSimilarArtists, type DeezerAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type AlbumSource, type CatalogAlbum } from '../lib/catalog'
import { getTopArtists } from '../lib/spotifyApi'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import { haptic, showToast } from '../lib/toast'
import {
  forgetSavedAlbum,
  readLibrary,
  readSavedItems,
  rememberSavedAlbum,
  toggleSaved,
} from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError) return err.message
  return 'Terjadi kesalahan. Coba lagi.'
}

function isExpired(err: unknown): boolean {
  return err instanceof AuthError && (err.code === 'NOT_LOGGED_IN' || err.code === 'SESSION_EXPIRED' || err.code === 'FORBIDDEN')
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

const GENRES = ['Pop', 'Rock', 'Hip Hop', 'R&B', 'Alternative', 'Electro', 'Folk', 'Jazz', 'Metal', 'Soul & Funk', 'Reggae', 'Blues']

function reasonForArtist(artist: string): string {
  return `Karena kamu mendengarkan ${artist}.`
}

export function RekomendasiPage() {
  const [loggedIn] = useState(() => hasStoredSession())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [artists, setArtists] = useState<string[]>([])
  const [artistsLoading, setArtistsLoading] = useState(loggedIn)
  const [cards, setCards] = useState<AlbumSource[]>([])
  const [loading, setLoading] = useState(loggedIn)
  const [error, setError] = useState<string | null>(null)
  const [queues, setQueues] = useState<Record<string, CatalogAlbum[]>>({})
  const [refreshKey, setRefreshKey] = useState(0)
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [guestGenre, setGuestGenre] = useState('Pop')
  const [guestAlbums, setGuestAlbums] = useState<CatalogAlbum[]>([])
  const [guestLoading, setGuestLoading] = useState(!loggedIn)
  const [guestError, setGuestError] = useState<string | null>(null)
  const [pullDistance, setPullDistance] = useState(0)
  const pullRef = useRef(0)
  const seqRef = useRef(0)
  const refreshedRef = useRef(false)

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])

  const refreshLibrary = useCallback(() => {
    setSavedItems(readSavedItems())
  }, [])

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false
    ;(async () => {
      try {
        const top = await getTopArtists(10)
        if (cancelled) return
        setArtists(top.map((artist) => artist.name))
      } catch (err) {
        if (cancelled) return
        if (isExpired(err)) setError(describeError(err))
        setArtists([])
      } finally {
        if (!cancelled) setArtistsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loggedIn])

  const loadRecommendations = useCallback(async (artistNames: string[]) => {
    if (artistNames.length === 0) {
      setCards([])
      setLoading(false)
      return
    }
    const seq = seqRef.current + 1
    seqRef.current = seq
    setLoading(true)
    setError(null)
    try {
      const seeds = shuffle(artistNames).slice(0, 5)
      const groups = await Promise.all(
        seeds.map(async (artist) => {
          try {
            const similar = shuffle(await getSimilarArtists(artist)).slice(0, 2)
            const albumLists = await Promise.all(
              similar.map(async (item) => {
                try {
                  const albums = await getArtistTopAlbums({ id: item.id, name: item.name })
                  return shuffle(albums.slice(0, 3)).map((album) => ({ ...album, artist: album.artist || item.name }))
                } catch {
                  return []
                }
              }),
            )
            const flat = albumLists.flat()
            const unique: DeezerAlbum[] = []
            const seen = new Set<string>()
            for (const album of shuffle(flat)) {
              const key = `${album.id || album.title}|${album.artist}`
              if (seen.has(key)) continue
              seen.add(key)
              unique.push(album)
            }
            const chosen = unique.slice(0, 4)
            const matched = await Promise.all(chosen.slice(0, 2).map((album) => matchToSpotify(album)))
            const catalogs: CatalogAlbum[] = chosen.slice(0, 2).map((album, index) => matched[index] ?? withSearchLink(deezerToCatalog(album)))
            const backup: CatalogAlbum[] = chosen.slice(2).map((album) => withSearchLink(deezerToCatalog(album)))
            return { artist, catalogs, backup }
          } catch {
            return { artist, catalogs: [] as CatalogAlbum[], backup: [] as CatalogAlbum[] }
          }
        }),
      )
      if (seqRef.current !== seq) return
      const lib = readLibrary()
      const excluded = new Set([...lib.heard, ...lib.disliked])
      const used = new Set<string>()
      const nextCards: AlbumSource[] = []
      const nextQueues: Record<string, CatalogAlbum[]> = {}
      for (const group of groups) {
        const reason = reasonForArtist(group.artist)
        const fresh = [...group.catalogs, ...group.backup].filter((album) => {
          if (excluded.has(album.id) || used.has(album.id)) return false
          if (album.spotifyId && (excluded.has(album.spotifyId) || used.has(album.spotifyId))) return false
          return true
        })
        if (fresh.length === 0) continue
        const visible = fresh.slice(0, 2)
        for (const album of visible) {
          nextCards.push({ album, reason })
          used.add(album.id)
          if (album.spotifyId) used.add(album.spotifyId)
        }
        nextQueues[reason] = fresh.slice(2)
      }
      setQueues(nextQueues)
      setCards(nextCards)
    } catch (err) {
      if (seqRef.current !== seq) return
      setError(isExpired(err) ? describeError(err) : 'Rekomendasi belum bisa dimuat.')
      setCards([])
    } finally {
      if (seqRef.current === seq) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!loggedIn || artistsLoading || artists.length === 0) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadRecommendations(artists)
    })
    return () => {
      active = false
    }
  }, [loggedIn, artistsLoading, artists, refreshKey, loadRecommendations])

  const loadGuestGenre = useCallback(async (genre: string) => {
    setGuestGenre(genre)
    setGuestLoading(true)
    setGuestError(null)
    try {
      const albums = await getGenreTopAlbums(genre)
      const catalog = albums.slice(0, 8).map((album) => withSearchLink(deezerToCatalog(album)))
      setGuestAlbums(catalog)
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : 'Gagal memuat genre.')
      setGuestAlbums([])
    } finally {
      setGuestLoading(false)
    }
  }, [])

  useEffect(() => {
    if (loggedIn) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadGuestGenre('Pop')
    })
    return () => {
      active = false
    }
  }, [loggedIn, loadGuestGenre])

  function handleSave(album: CatalogAlbum) {
    const wasSaved = savedIds.has(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    refreshLibrary()
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
  }

  function swapCard(index: number) {
    const card = cards[index]
    if (!card) return
    const next = queues[card.reason]?.[0]
    if (!next) return
    setQueues((prev) => ({ ...prev, [card.reason]: (prev[card.reason] ?? []).slice(1) }))
    setCards((current) => current.map((item, idx) => (idx === index ? { album: next, reason: card.reason } : item)))
    haptic(6)
  }

  const reload = useCallback(() => {
    refreshedRef.current = true
    setQueues({})
    setRefreshKey((key) => key + 1)
  }, [])

  useEffect(() => {
    if (!loading && refreshedRef.current) {
      refreshedRef.current = false
      haptic(8)
      showToast('Rekomendasi diperbarui')
    }
  }, [loading])

  useEffect(() => {
    if (!loggedIn) return
    let startY: number | null = null
    let pulling = false
    function setPull(value: number) {
      pullRef.current = value
      setPullDistance(value)
    }
    function onStart(event: TouchEvent) {
      if (loading || window.scrollY > 0 || event.touches.length !== 1) return
      startY = event.touches[0].clientY
      pulling = true
    }
    function onMove(event: TouchEvent) {
      if (!pulling || startY === null) return
      const dy = event.touches[0].clientY - startY
      if (dy <= 0) {
        if (pullRef.current !== 0) setPull(0)
        return
      }
      if (dy > 5 && event.cancelable) event.preventDefault()
      setPull(Math.min(88, dy * 0.5))
    }
    function onEnd() {
      if (!pulling) return
      pulling = false
      startY = null
      const shouldReload = pullRef.current >= 56
      setPull(0)
      if (shouldReload) reload()
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
    }
  }, [loggedIn, loading, reload])

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main dengaran">
        <div className="pull-indicator" style={{ height: loading ? 36 : pullDistance }} aria-hidden="true">
          {(loading || pullDistance > 0) && (
            <span className={loading ? 'pull-spinner' : 'pull-arrow'} style={{ transform: loading ? undefined : `rotate(${Math.min(180, pullDistance * 2.4)}deg)` }}>
              <IconRefresh size={18} />
            </span>
          )}
        </div>
        <section className="dengaran-head">
          <div>
            <p className="eyebrow">Dari Spotify</p>
            <h1 className="page-title page-title-left">Rekomendasi</h1>
            <p className="lead">Album dan EP dari artis yang kamu dengarkan.</p>
            {loggedIn && <p className="pull-hint">Tarik ke bawah untuk memperbarui.</p>}
          </div>
        </section>

        {!loggedIn ? (
          <>
            <div className="login-prompt">
              <p className="login-prompt-text">Masuk untuk rekomendasi dari artis yang kamu dengarkan.</p>
              <button className="btn btn-primary btn-small" type="button" onClick={() => void handleLogin()}>
                Masuk dengan Spotify
              </button>
              {loginError && (
                <p className="notice" role="alert">
                  {loginError}
                </p>
              )}
            </div>
            <section className="guest-genre">
              <h2 className="section-title">Atau pilih genre</h2>
              <div className="genre-chips">
                {GENRES.map((genre) => (
                  <button
                    key={genre}
                    className={`genre-chip${guestGenre === genre ? ' genre-chip-active' : ''}`}
                    type="button"
                    onClick={() => void loadGuestGenre(genre)}
                  >
                    {genre}
                  </button>
                ))}
              </div>
              {guestLoading ? (
                <p className="muted">Memuat…</p>
              ) : guestError ? (
                <p className="notice" role="alert">{guestError}</p>
              ) : guestAlbums.length > 0 ? (
                <div className="card-grid guest-grid">
                  {guestAlbums.map((album) => (
                    <AlbumCard
                      key={album.id}
                      album={album}
                      saved={savedIds.has(album.id)}
                      onSave={() => handleSave(album)}
                      onDetails={() => setDetailAlbum(album)}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          </>
        ) : loading ? (
          <div className="listen-list" aria-busy="true">
            {[0, 1, 2, 3].map((item) => (
              <div className="listen-card listen-card-skeleton" key={item}>
                <div className="skeleton listen-skeleton-cover" />
                <div className="listen-skeleton-lines">
                  <div className="skeleton card-skeleton-line" />
                  <div className="skeleton card-skeleton-line card-skeleton-line-short" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : cards.length === 0 ? (
          <div className="empty">
            <p className="empty-title">Belum ada rekomendasi</p>
            <p className="empty-text">Tarik ke bawah untuk mencoba lagi.</p>
          </div>
        ) : (
          <>
            <div className="listen-list">
              {cards.map((source, index) => {
                const album = source.album
                const artistLine = album.artists.join(', ')
                const meta = [album.year, album.kind === 'ep' ? 'EP' : 'Album', album.genre].filter(Boolean).join(' · ')
                const href = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`
                const canSwap = (queues[source.reason]?.length ?? 0) > 0
                return (
                  <article className="listen-card" key={`${source.reason}-${album.id}-${index}`}>
                    <button className="listen-main" type="button" onClick={() => setDetailAlbum(album)} aria-label={`Lihat detail ${album.title} oleh ${artistLine}`}>
                      <div className="listen-cover-wrap">
                        {album.coverUrl ? (
                          <img className="album-cover" src={album.coverUrl} alt={`Sampul ${album.title} oleh ${artistLine}`} width={320} height={320} loading="lazy" />
                        ) : (
                          <div className="album-cover album-cover-empty" aria-hidden="true">
                            <IconNote size={24} />
                          </div>
                        )}
                      </div>
                      <div className="listen-body">
                        <p className="album-label">{source.reason}</p>
                        <h2 className="album-card-title listen-title">{album.title}</h2>
                        <p className="album-card-artist">{artistLine}</p>
                        <p className="album-card-meta">{meta}</p>
                      </div>
                    </button>
                    <div className="listen-actions">
                      <a
                        className="btn btn-primary btn-small listen-primary"
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Buka Spotify
                        <IconArrowUpRight size={15} />
                      </a>
                      <div className="tool-row">
                        <button
                          className={`tool-btn${savedIds.has(album.id) ? ' tool-btn-active' : ''}`}
                          type="button"
                          onClick={() => handleSave(album)}
                          aria-pressed={savedIds.has(album.id)}
                          aria-label={savedIds.has(album.id) ? `Hapus ${album.title} dari koleksi` : `Simpan ${album.title}`}
                        >
                          <IconBookmark size={15} filled={savedIds.has(album.id)} />
                          <span>{savedIds.has(album.id) ? 'Tersimpan' : 'Simpan'}</span>
                        </button>
                        <button
                          className="tool-btn"
                          type="button"
                          onClick={() => swapCard(index)}
                          disabled={!canSwap}
                          aria-label={`Ganti ${album.title}`}
                          title="Ganti"
                        >
                          <IconRefresh size={15} />
                          <span>Ganti</span>
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </>
        )}
      </main>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          saved={savedIds.has(detailAlbum.id)}
          onClose={() => setDetailAlbum(null)}
          onSave={() => handleSave(detailAlbum)}
        />
      )}
    </div>
  )
}
