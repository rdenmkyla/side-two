import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowLeft, IconBookmark, IconNote, IconRefresh } from '../components/Icons'
import { getArtistTopAlbums, getArtistTopAlbumsByName, getGenreTopAlbums, getSimilarArtists, type DeezerAlbum } from '../lib/deezer'
import { deezerToCatalog, matchMany, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import { getTopArtists, getTopTracks } from '../lib/spotifyApi'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import { forgetSavedAlbum, readLibrary, readSavedItems, rememberSavedAlbum, toggleSaved } from '../lib/storage'
import { haptic, showToast } from '../lib/toast'

type Shelf = { artist: string; reason: string; albums: CatalogAlbum[] }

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
const SEEN_KEY = 'side-two:seen-recommendations'

function readSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function writeSeen(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set(ids)].slice(-200)))
  } catch {
    // abaikan
  }
}

function genreKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase()
}

export function RekomendasiPage() {
  const [loggedIn, setLoggedIn] = useState(() => hasStoredSession())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [artists, setArtists] = useState<string[]>([])
  const [artistsLoading, setArtistsLoading] = useState(loggedIn)
  const [shelves, setShelves] = useState<Shelf[]>([])
  const [loading, setLoading] = useState(loggedIn)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [selectedShelf, setSelectedShelf] = useState<Shelf | null>(null)
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [pullDistance, setPullDistance] = useState(0)
  const pullRef = useRef(0)
  const seqRef = useRef(0)
  const refreshedRef = useRef(false)
  const [guestGenre, setGuestGenre] = useState('Pop')
  const [guestAlbums, setGuestAlbums] = useState<CatalogAlbum[]>([])
  const [guestLoading, setGuestLoading] = useState(!loggedIn)
  const [guestError, setGuestError] = useState<string | null>(null)

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])

  const refreshSaved = useCallback(() => {
    setSavedItems(readSavedItems())
  }, [])

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false
    ;(async () => {
      try {
        const [medium, longTerm, tracks] = await Promise.all([
          getTopArtists(15, 'medium_term'),
          getTopArtists(10, 'long_term'),
          getTopTracks(10, 'medium_term'),
        ])
        if (cancelled) return
        const names: string[] = []
        const seenNames = new Set<string>()
        const add = (value: string | undefined | null) => {
          const name = (value ?? '').trim()
          if (!name) return
          const key = name.toLowerCase()
          if (seenNames.has(key)) return
          seenNames.add(key)
          names.push(name)
        }
        medium.forEach((artist) => add(artist.name))
        longTerm.forEach((artist) => add(artist.name))
        tracks.forEach((track) => add(track.artists?.[0]?.name))
        setArtists(names)
        if (names.length === 0) setLoading(false)
      } catch (err) {
        if (cancelled) return
        if (isExpired(err)) {
          setLoggedIn(false)
          setLoginError(describeError(err))
        } else {
          setError(describeError(err))
        }
        setArtists([])
        setLoading(false)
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
      setShelves([])
      setLoading(false)
      return
    }
    const seq = seqRef.current + 1
    seqRef.current = seq
    setLoading(true)
    setError(null)
    try {
      const build = async (ignoreSeen: boolean): Promise<Shelf[]> => {
        const seeds = shuffle(artistNames).slice(0, 6)
        const groups = await Promise.all(
          seeds.map(async (artist) => {
            try {
              const similar = shuffle(await getSimilarArtists(artist)).slice(0, 2)
              const albumLists = await Promise.all(
                similar.map(async (item) => {
                  try {
                    const albums = await getArtistTopAlbums({ id: item.id, name: item.name })
                    return shuffle(albums.slice(0, 4)).map((album) => ({ ...album, artist: album.artist || item.name }))
                  } catch {
                    return []
                  }
                }),
              )
              let raw = shuffle(albumLists.flat())
              if (raw.length === 0) {
                try {
                  const own = await getArtistTopAlbumsByName(artist)
                  raw = own.slice(0, 4).map((album) => ({ ...album, artist: album.artist || artist }))
                } catch {
                  raw = []
                }
              }
              const unique: DeezerAlbum[] = []
              const seenKey = new Set<string>()
              for (const album of raw) {
                const key = `${album.id || album.title}|${album.artist}`
                if (seenKey.has(key)) continue
                seenKey.add(key)
                unique.push(album)
              }
              return { artist, raw: unique }
            } catch {
              return { artist, raw: [] as DeezerAlbum[] }
            }
          }),
        )
        if (seqRef.current !== seq) return []
        const lib = readLibrary()
        const excluded = new Set([...lib.heard, ...lib.disliked])
        const seenIds = new Set(ignoreSeen ? [] : readSeen())
        const usedAlbumIds = new Set<string>()
        const usedSpotifyIds = new Set<string>()
        const usedArtistNames = new Set<string>()
        const usedGenres = new Set<string>()
        const nextShelves: Shelf[] = []
        for (const group of groups) {
          if (nextShelves.length >= 3) break
          const seedKey = group.artist.trim().toLowerCase()
          const candidateRaw = group.raw.filter((album) => {
            const dzId = `dz:${album.id}`
            if (excluded.has(dzId)) return false
            if (!ignoreSeen && seenIds.has(dzId)) return false
            const artistKey = (album.artist ?? '').trim().toLowerCase()
            if (usedArtistNames.has(artistKey)) return false
            return true
          })
          if (candidateRaw.length === 0) continue
          const pickedRaw: DeezerAlbum[] = []
          const shelfArtists = new Set<string>()
          for (const album of candidateRaw) {
            const artistKey = (album.artist ?? '').trim().toLowerCase()
            if (shelfArtists.has(artistKey)) continue
            shelfArtists.add(artistKey)
            pickedRaw.push(album)
            if (pickedRaw.length >= 6) break
          }
          const matched = await matchMany(pickedRaw, 6)
          if (seqRef.current !== seq) return []
          const uniqueAlbums: CatalogAlbum[] = []
          for (const album of matched) {
            if (usedAlbumIds.has(album.id)) continue
            if (album.spotifyId && usedSpotifyIds.has(album.spotifyId)) continue
            if (excluded.has(album.id)) continue
            const artistKey = (album.artists[0] ?? '').trim().toLowerCase()
            if (usedArtistNames.has(artistKey)) continue
            usedAlbumIds.add(album.id)
            if (album.spotifyId) usedSpotifyIds.add(album.spotifyId)
            usedArtistNames.add(artistKey)
            uniqueAlbums.push(album)
          }
          if (uniqueAlbums.length === 0) continue
          const genreCounts = new Map<string, number>()
          for (const album of uniqueAlbums) {
            const key = genreKey(album.genre)
            if (key) genreCounts.set(key, (genreCounts.get(key) ?? 0) + 1)
          }
          const topGenre = [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
          if (topGenre && usedGenres.has(topGenre)) continue
          if (topGenre) usedGenres.add(topGenre)
          usedArtistNames.add(seedKey)
          nextShelves.push({
            artist: group.artist,
            reason: `Karena kamu mendengarkan ${group.artist}`,
            albums: uniqueAlbums,
          })
        }
        return nextShelves
      }
      let nextShelves = await build(false)
      if (seqRef.current !== seq) return
      if (nextShelves.length === 0) {
        writeSeen([])
        nextShelves = await build(true)
      }
      if (seqRef.current !== seq) return
      setShelves(nextShelves)
      const shownIds = nextShelves.flatMap((shelf) =>
        shelf.albums.flatMap((album) => (album.spotifyId ? [album.id, album.spotifyId] : [album.id])),
      )
      writeSeen([...readSeen(), ...shownIds])
    } catch (err) {
      if (seqRef.current !== seq) return
      if (isExpired(err)) {
        setLoggedIn(false)
        setLoginError(describeError(err))
      } else {
        setError('Rekomendasi belum bisa dimuat.')
      }
      setShelves([])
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
      setGuestAlbums(albums.slice(0, 8).map((album) => withSearchLink(deezerToCatalog(album))))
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
    refreshSaved()
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
  }

  const reload = useCallback(() => {
    refreshedRef.current = true
    setSelectedShelf(null)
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

        {selectedShelf ? (
          <section className="shelf-detail">
            <button className="back-btn shelf-back" type="button" onClick={() => setSelectedShelf(null)}>
              <IconArrowLeft size={16} />
              Kembali
            </button>
            <h1 className="page-title page-title-left shelf-detail-title">{selectedShelf.reason}</h1>
            <div className="featured-grid">
              {selectedShelf.albums.map((album) => (
                <AlbumCard
                  key={album.id}
                  album={album}
                  saved={savedIds.has(album.id)}
                  onSave={() => handleSave(album)}
                  onDetails={() => setDetailAlbum(album)}
                />
              ))}
            </div>
          </section>
        ) : (
          <>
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
                {[0, 1, 2].map((item) => (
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
            ) : shelves.length === 0 ? (
              <div className="empty">
                <p className="empty-title">Belum ada rekomendasi</p>
                <p className="empty-text">Tarik ke bawah untuk mencoba lagi.</p>
              </div>
            ) : (
              <div className="shelf-list">
                {shelves.map((shelf) => (
                  <section className="shelf" key={shelf.artist}>
                    <div className="shelf-head">
                      <h2 className="shelf-title">{shelf.reason}</h2>
                      <button className="text-btn" type="button" onClick={() => setSelectedShelf(shelf)}>
                        Lebih banyak
                      </button>
                    </div>
                    <div className="shelf-track">
                      {shelf.albums.map((album) => {
                        const artistLine = album.artists.join(', ')
                        const meta = [album.year, album.kind === 'ep' ? 'EP' : 'Album'].filter(Boolean).join(' · ')
                        const href = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`
                        return (
                          <article className="shelf-card" key={album.id}>
                            <button
                              className="shelf-cover-btn"
                              type="button"
                              onClick={() => setDetailAlbum(album)}
                              aria-label={`Lihat detail ${album.title} oleh ${artistLine}`}
                            >
                              {album.coverUrl ? (
                                <img className="album-cover" src={album.coverUrl} alt={`Sampul ${album.title} oleh ${artistLine}`} width={200} height={200} loading="lazy" />
                              ) : (
                                <span className="album-cover album-cover-empty" aria-hidden="true">
                                  <IconNote size={22} />
                                </span>
                              )}
                            </button>
                            <h3 className="shelf-card-title">{album.title}</h3>
                            <p className="shelf-card-artist">{artistLine}</p>
                            <p className="shelf-card-meta">{meta}</p>
                            <div className="shelf-card-actions">
                              <a className="btn btn-primary btn-small shelf-spotify" href={href} target="_blank" rel="noopener noreferrer">
                                Spotify
                              </a>
                              <button
                                className={`icon-btn shelf-save${savedIds.has(album.id) ? ' icon-btn-active' : ''}`}
                                type="button"
                                onClick={() => handleSave(album)}
                                aria-pressed={savedIds.has(album.id)}
                                aria-label={savedIds.has(album.id) ? `Hapus ${album.title} dari koleksi` : `Simpan ${album.title}`}
                                title={savedIds.has(album.id) ? 'Tersimpan' : 'Simpan'}
                              >
                                <IconBookmark size={15} filled={savedIds.has(album.id)} />
                              </button>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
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
