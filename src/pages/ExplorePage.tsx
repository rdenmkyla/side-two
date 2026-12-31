import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowLeft, IconClose, IconSearch } from '../components/Icons'
import { deezerToCatalog, matchMany, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import {
  getArtistDetails,
  getArtistInfo,
  getSimilarArtists,
  searchArtists,
  searchDeezerAlbums,
  type DeezerArtist,
  type DeezerRelatedArtist,
} from '../lib/deezer'
import { getTopArtists } from '../lib/spotifyApi'
import { hasStoredSession } from '../lib/spotifyAuth'
import { forgetSavedAlbum, readSavedItems, rememberSavedAlbum, toggleSaved } from '../lib/storage'
import { haptic, showToast } from '../lib/toast'

const SEARCH_HISTORY_KEY = 'side-two:search-history'
const CURATED_ARTISTS = [
  'Taylor Swift',
  'Daft Punk',
  'Radiohead',
  'Tame Impala',
  'SZA',
  'Kendrick Lamar',
  'The Weeknd',
  'Nirvana',
  'Coldplay',
  'Billie Eilish',
]

type RecentSearch =
  | { type: 'artist'; artist: DeezerArtist }
  | { type: 'album'; album: CatalogAlbum }

function readRecent(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is RecentSearch => {
      if (!item || typeof item !== 'object') return false
      const entry = item as { type?: string; artist?: DeezerArtist; album?: CatalogAlbum }
      if (entry.type === 'artist') {
        return Boolean(entry.artist && typeof entry.artist.id === 'string' && typeof entry.artist.name === 'string')
      }
      if (entry.type === 'album') {
        return Boolean(entry.album && typeof entry.album.id === 'string' && typeof entry.album.title === 'string')
      }
      return false
    })
  } catch {
    return []
  }
}

function writeRecent(items: RecentSearch[]): void {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items.slice(0, 10)))
  } catch {
    // abaikan
  }
}

function recentKey(item: RecentSearch): string {
  return item.type === 'artist' ? `artist:${item.artist.id}` : `album:${item.album.id}`
}

function formatFans(fans: number): string {
  if (fans >= 1_000_000) return `${(fans / 1_000_000).toFixed(1).replace('.', ',')} jt pendengar`
  if (fans >= 1_000) return `${Math.round(fans / 1_000)} rb pendengar`
  return `${fans} pendengar`
}

function errorText(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return 'Terjadi kesalahan. Coba lagi.'
}

export function ExplorePage() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchNonce, setSearchNonce] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [resultArtists, setResultArtists] = useState<DeezerArtist[]>([])
  const [resultAlbums, setResultAlbums] = useState<CatalogAlbum[]>([])
  const [recent, setRecent] = useState<RecentSearch[]>(() => readRecent())
  const [selected, setSelected] = useState<DeezerArtist | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [artistCards, setArtistCards] = useState<CatalogAlbum[]>([])
  const [relatedArtists, setRelatedArtists] = useState<DeezerRelatedArtist[]>([])
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [suggestedArtists, setSuggestedArtists] = useState<DeezerArtist[]>([])
  const [suggestedLoading, setSuggestedLoading] = useState(true)
  const [suggestedError, setSuggestedError] = useState<string | null>(null)
  const [showAllArtists, setShowAllArtists] = useState(false)
  const searchSeq = useRef(0)
  const detailSeq = useRef(0)

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])

  function refresh() {
    setSavedItems(readSavedItems())
  }

  const remember = useCallback((item: RecentSearch) => {
    setRecent((current) => {
      const key = recentKey(item)
      const next = [item, ...current.filter((entry) => recentKey(entry) !== key)].slice(0, 10)
      writeRecent(next)
      return next
    })
  }, [])

  function removeRecent(item: RecentSearch) {
    setRecent((current) => {
      const key = recentKey(item)
      const next = current.filter((entry) => recentKey(entry) !== key)
      writeRecent(next)
      return next
    })
  }

  function clearRecent() {
    setRecent([])
    writeRecent([])
  }

  const loadSuggested = useCallback(async () => {
    setSuggestedLoading(true)
    setSuggestedError(null)
    try {
      let artists: DeezerArtist[] = []
      if (hasStoredSession()) {
        try {
          const top = await getTopArtists(4)
          const similarLists = await Promise.all(
            top.slice(0, 3).map(async (artist) => {
              try {
                return await getSimilarArtists(artist.name)
              } catch {
                return []
              }
            }),
          )
          const seen = new Set<string>()
          const merged = similarLists
            .flat()
            .filter((item) => {
              if (seen.has(item.id) || seen.has(item.name.toLowerCase())) return false
              seen.add(item.id)
              seen.add(item.name.toLowerCase())
              return true
            })
            .slice(0, 8)
          const infos = await Promise.all(
            merged.map(async (item) => {
              try {
                return await getArtistInfo(item.id)
              } catch {
                return { id: item.id, name: item.name, imageUrl: null }
              }
            }),
          )
          artists = infos
        } catch {
          // fallback ke kurasi
        }
      }
      if (artists.length === 0) {
        const found = await Promise.all(
          CURATED_ARTISTS.map(async (name) => {
            try {
              const list = await searchArtists(name)
              return list[0] ?? null
            } catch {
              return null
            }
          }),
        )
        const seen = new Set<string>()
        artists = found.filter((item): item is DeezerArtist => {
          if (!item) return false
          if (seen.has(item.id)) return false
          seen.add(item.id)
          return true
        })
      }
      setSuggestedArtists(artists.slice(0, 8))
    } catch (err) {
      setSuggestedError(errorText(err))
    } finally {
      setSuggestedLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadSuggested()
    })
    return () => {
      active = false
    }
  }, [loadSuggested])

  useEffect(() => {
    if (!searchOpen) return
    const text = query.trim()
    const seq = searchSeq.current + 1
    searchSeq.current = seq
    const timer = window.setTimeout(async () => {
      if (text.length < 2) {
        setResultArtists([])
        setResultAlbums([])
        setSearching(false)
        setSearchError(null)
        return
      }
      setSearching(true)
      setSearchError(null)
      try {
        const [artists, albums] = await Promise.all([
          searchArtists(text).catch(() => [] as DeezerArtist[]),
          searchDeezerAlbums(text).catch(() => []),
        ])
        if (searchSeq.current !== seq) return
        setResultArtists(artists)
        setResultAlbums(albums.slice(0, 12).map((album) => withSearchLink(deezerToCatalog(album))))
      } catch (err) {
        if (searchSeq.current !== seq) return
        setSearchError(errorText(err))
        setResultArtists([])
        setResultAlbums([])
      } finally {
        if (searchSeq.current === seq) setSearching(false)
      }
    }, text.length < 2 ? 0 : 320)
    return () => window.clearTimeout(timer)
  }, [query, searchNonce, searchOpen])

  async function openArtist(artist: DeezerArtist, options?: { keepSearch?: boolean }) {
    haptic(6)
    remember({ type: 'artist', artist })
    setSelected(artist)
    setShowAllArtists(false)
    if (!options?.keepSearch) setSearchOpen(false)
    setDetailsError(null)
    setArtistCards([])
    setRelatedArtists([])
    window.scrollTo({ top: 0 })
    const seq = detailSeq.current + 1
    detailSeq.current = seq
    setLoadingDetails(true)
    try {
      const data = await getArtistDetails(artist.id)
      if (detailSeq.current !== seq) return
      const sorted = [...data.albums].sort((a, b) =>
        (b.releaseDate ?? b.year ?? '').localeCompare(a.releaseDate ?? a.year ?? ''),
      )
      const own = await matchMany(sorted.slice(0, 16), 16)
      if (detailSeq.current !== seq) return
      own.sort((a, b) => (b.releaseDate ?? b.year ?? '').localeCompare(a.releaseDate ?? a.year ?? ''))
      setArtistCards(own)
      setRelatedArtists(data.relatedArtists.slice(0, 8))
    } catch (err) {
      if (detailSeq.current !== seq) return
      setDetailsError(errorText(err))
    } finally {
      if (detailSeq.current === seq) setLoadingDetails(false)
    }
  }

  function backFromArtist() {
    detailSeq.current += 1
    setSelected(null)
    setDetailsError(null)
    setArtistCards([])
    setRelatedArtists([])
    setLoadingDetails(false)
  }

  function openSearch() {
    setSearchOpen(true)
    setQuery('')
    setResultArtists([])
    setResultAlbums([])
    setSearchError(null)
  }

  function closeSearch() {
    searchSeq.current += 1
    setSearchOpen(false)
    setQuery('')
    setResultArtists([])
    setResultAlbums([])
    setSearchError(null)
    setSearching(false)
  }

  function openAlbumResult(album: CatalogAlbum) {
    haptic(6)
    remember({ type: 'album', album })
    setDetailAlbum(album)
  }

  function handleSave(album: CatalogAlbum) {
    const wasSaved = savedIds.has(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    refresh()
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
  }

  // Swipe-right from left edge to go back (detail artist / search page)
  useEffect(() => {
    if (!selected && !searchOpen) return
    let startX: number | null = null
    let startY = 0
    function onStart(event: TouchEvent) {
      if (event.touches.length !== 1) return
      const x = event.touches[0].clientX
      if (x > 36) return
      startX = x
      startY = event.touches[0].clientY
    }
    function onEnd(event: TouchEvent) {
      if (startX === null) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - startX
      const dy = Math.abs(touch.clientY - startY)
      startX = null
      if (dx > 70 && dy < 60) {
        if (selected) backFromArtist()
        else if (searchOpen) closeSearch()
      }
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [selected, searchOpen])

  const trimmedQuery = query.trim()
  const showResults = trimmedQuery.length >= 2

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main explore">
        {selected ? (
          <section className="artist-detail">
            <button className="back-btn" type="button" onClick={backFromArtist}>
              <IconArrowLeft size={16} />
              Kembali
            </button>

            <div className="artist-head">
              {selected.imageUrl ? (
                <img className="artist-avatar artist-avatar-lg" src={selected.imageUrl} alt="" width={72} height={72} />
              ) : (
                <span className="artist-avatar artist-avatar-lg artist-avatar-empty" aria-hidden="true" />
              )}
              <div>
                <p className="eyebrow">Musisi</p>
                <h1 className="page-title page-title-left artist-title">{selected.name}</h1>
              </div>
            </div>

            {detailsError && (
              <div className="notice-row" role="alert">
                <p className="notice">{detailsError}</p>
                <button className="btn btn-secondary btn-small" type="button" onClick={() => void openArtist(selected, { keepSearch: searchOpen })}>
                  Coba lagi
                </button>
              </div>
            )}

            {loadingDetails && <p className="muted">Memuat…</p>}

            {!loadingDetails && artistCards.length > 0 && (
              <section className="detail-section" aria-labelledby="artist-albums-title">
                <div className="section-head">
                  <h2 className="section-title" id="artist-albums-title">
                    Album &amp; EP
                  </h2>
                </div>
                <div className="featured-grid">
                  {artistCards.map((album, index) => (
                    <AlbumCard
                      key={`${album.id}-${index}`}
                      album={album}
                      saved={savedIds.has(album.id)}
                      onSave={() => handleSave(album)}
                      onDetails={() => setDetailAlbum(album)}
                    />
                  ))}
                </div>
              </section>
            )}

            {!loadingDetails && relatedArtists.length > 0 && (
              <section className="detail-section" aria-labelledby="related-title">
                <div className="section-head">
                  <h2 className="section-title" id="related-title">
                    Musisi serupa
                  </h2>
                </div>
                <div className="shelf-track">
                  {relatedArtists.map((artist) => (
                    <button
                      className="artist-shelf-card"
                      key={artist.id}
                      type="button"
                      onClick={() =>
                        void openArtist(
                          { id: artist.id, name: artist.name, imageUrl: artist.imageUrl, fans: artist.fans },
                          { keepSearch: searchOpen },
                        )
                      }
                    >
                      {artist.imageUrl ? (
                        <img className="artist-shelf-avatar" src={artist.imageUrl} alt="" width={96} height={96} loading="lazy" />
                      ) : (
                        <span className="artist-shelf-avatar artist-avatar-empty" aria-hidden="true" />
                      )}
                      <span className="artist-shelf-name">{artist.name}</span>
                      {typeof artist.fans === 'number' && artist.fans > 0 && (
                        <span className="artist-shelf-meta">{formatFans(artist.fans)}</span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {!loadingDetails && artistCards.length === 0 && !detailsError && (
              <p className="muted">Belum ada album atau EP untuk musisi ini di Deezer.</p>
            )}
          </section>
        ) : searchOpen ? (
          <section className="search-page">
            <div className="search-top">
              <button className="back-btn" type="button" onClick={closeSearch} aria-label="Kembali">
                <IconArrowLeft size={16} />
              </button>
              <div className="search-field">
                <IconSearch size={18} />
                <input
                  className="search-input"
                  type="search"
                  value={query}
                  autoFocus
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setQuery('')
                  }}
                  placeholder="Musisi, album, atau EP"
                  aria-label="Cari musisi, album, atau EP"
                  autoComplete="off"
                  spellCheck={false}
                />
                {query && (
                  <button className="search-clear" type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">
                    <IconClose size={15} />
                  </button>
                )}
              </div>
            </div>

            {searchError && (
              <div className="notice-row" role="alert">
                <p className="notice">{searchError}</p>
                <button className="btn btn-secondary btn-small" type="button" onClick={() => setSearchNonce((n) => n + 1)}>
                  Coba lagi
                </button>
              </div>
            )}

            {showResults ? (
              <>
                {searching && (
                  <p className="muted" role="status" aria-live="polite">
                    Mencari…
                  </p>
                )}
                {!searching && resultArtists.length === 0 && resultAlbums.length === 0 && !searchError && (
                  <p className="muted" role="status" aria-live="polite">
                    Tidak ditemukan.
                  </p>
                )}
                {resultArtists.length > 0 && (
                  <section className="search-section" aria-label="Hasil musisi">
                    <h2 className="section-title">Musisi</h2>
                    <ul className="artist-list">
                      {resultArtists.map((artist) => (
                        <li key={artist.id}>
                          <button className="artist-row" type="button" onClick={() => void openArtist(artist, { keepSearch: true })}>
                            {artist.imageUrl ? (
                              <img className="artist-avatar" src={artist.imageUrl} alt="" width={48} height={48} loading="lazy" />
                            ) : (
                              <span className="artist-avatar artist-avatar-empty" aria-hidden="true" />
                            )}
                            <span className="artist-row-text">
                              <span className="artist-row-name">{artist.name}</span>
                              {typeof artist.fans === 'number' && artist.fans > 0 && (
                                <span className="artist-row-meta">{formatFans(artist.fans)}</span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {resultAlbums.length > 0 && (
                  <section className="search-section" aria-label="Hasil album dan EP">
                    <h2 className="section-title">Album &amp; EP</h2>
                    <ul className="search-album-list">
                      {resultAlbums.map((album) => (
                        <li key={album.id}>
                          <button className="search-album-row" type="button" onClick={() => openAlbumResult(album)}>
                            {album.coverUrl ? (
                              <img className="search-album-cover" src={album.coverUrl} alt="" width={48} height={48} loading="lazy" />
                            ) : (
                              <span className="search-album-cover search-album-cover-empty" aria-hidden="true" />
                            )}
                            <span className="artist-row-text">
                              <span className="artist-row-name">{album.title}</span>
                              <span className="artist-row-meta">
                                {[album.artists.join(', '), album.year, album.kind === 'ep' ? 'EP' : 'Album'].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            ) : (
              <section className="search-recent">
                {recent.length > 0 ? (
                  <>
                    <div className="shelf-head">
                      <h2 className="section-title">Pencarian terakhir</h2>
                      <button className="text-btn" type="button" onClick={clearRecent}>
                        Hapus semua
                      </button>
                    </div>
                    <ul className="search-recent-list">
                      {recent.map((item) => (
                        <li className="history-item" key={recentKey(item)}>
                          <button
                            className="history-main"
                            type="button"
                            onClick={() => {
                              if (item.type === 'artist') void openArtist(item.artist, { keepSearch: true })
                              else openAlbumResult(item.album)
                            }}
                          >
                            {item.type === 'artist' ? (
                              item.artist.imageUrl ? (
                                <img className="artist-avatar" src={item.artist.imageUrl} alt="" width={40} height={40} loading="lazy" />
                              ) : (
                                <span className="artist-avatar artist-avatar-empty" aria-hidden="true" />
                              )
                            ) : item.album.coverUrl ? (
                              <img className="search-album-cover" src={item.album.coverUrl} alt="" width={40} height={40} loading="lazy" />
                            ) : (
                              <span className="search-album-cover search-album-cover-empty" aria-hidden="true" />
                            )}
                            <span className="history-text">
                              <span className="artist-row-name">{item.type === 'artist' ? item.artist.name : item.album.title}</span>
                              <span className="artist-row-meta">{item.type === 'artist' ? 'Musisi' : 'Album / EP'}</span>
                            </span>
                          </button>
                          <button
                            className="history-remove"
                            type="button"
                            onClick={() => removeRecent(item)}
                            aria-label={`Hapus ${item.type === 'artist' ? item.artist.name : item.album.title} dari pencarian terakhir`}
                            title="Hapus"
                          >
                            <IconClose size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="muted">Cari musisi, album, atau EP.</p>
                )}
              </section>
            )}
          </section>
        ) : showAllArtists ? (
          <section className="artist-detail">
            <button className="back-btn" type="button" onClick={() => setShowAllArtists(false)}>
              <IconArrowLeft size={16} />
              Kembali
            </button>
            <h1 className="page-title page-title-left">Rekomendasi musisi</h1>
            {suggestedLoading ? (
              <p className="muted">Memuat…</p>
            ) : suggestedError ? (
              <p className="notice" role="alert">{suggestedError}</p>
            ) : (
              <ul className="artist-list" aria-label="Semua rekomendasi musisi">
                {suggestedArtists.map((artist) => (
                  <li key={artist.id}>
                    <button className="artist-row" type="button" onClick={() => void openArtist(artist)}>
                      {artist.imageUrl ? (
                        <img className="artist-avatar" src={artist.imageUrl} alt="" width={48} height={48} loading="lazy" />
                      ) : (
                        <span className="artist-avatar artist-avatar-empty" aria-hidden="true" />
                      )}
                      <span className="artist-row-text">
                        <span className="artist-row-name">{artist.name}</span>
                        {typeof artist.fans === 'number' && artist.fans > 0 && (
                          <span className="artist-row-meta">{formatFans(artist.fans)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <>
            <section className="explore-hero">
              <p className="eyebrow">Jelajah</p>
              <h1 className="page-title page-title-left">Cari musisi</h1>
              <p className="lead">Cari musisi, album, atau EP.</p>
              <button className="search-launcher" type="button" onClick={openSearch}>
                <IconSearch size={18} />
                <span>Cari musisi, album, atau EP</span>
              </button>
            </section>

            <section className="suggested-section" aria-labelledby="suggested-title">
              <div className="shelf-head">
                <h2 className="section-title" id="suggested-title">
                  Rekomendasi musisi
                </h2>
                {suggestedArtists.length > 0 && (
                  <button className="text-btn" type="button" onClick={() => setShowAllArtists(true)}>
                    Lebih banyak
                  </button>
                )}
              </div>
              {suggestedLoading ? (
                <p className="muted">Memuat…</p>
              ) : suggestedError ? (
                <div className="notice-row" role="alert">
                  <p className="notice">{suggestedError}</p>
                  <button className="btn btn-secondary btn-small" type="button" onClick={() => void loadSuggested()}>
                    Coba lagi
                  </button>
                </div>
              ) : (
                <div className="shelf-track">
                  {suggestedArtists.map((artist) => (
                    <button
                      className="artist-shelf-card"
                      key={artist.id}
                      type="button"
                      onClick={() => void openArtist(artist)}
                    >
                      {artist.imageUrl ? (
                        <img className="artist-shelf-avatar" src={artist.imageUrl} alt="" width={96} height={96} loading="lazy" />
                      ) : (
                        <span className="artist-shelf-avatar artist-avatar-empty" aria-hidden="true" />
                      )}
                      <span className="artist-shelf-name">{artist.name}</span>
                      {typeof artist.fans === 'number' && artist.fans > 0 && (
                        <span className="artist-shelf-meta">{formatFans(artist.fans)}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </section>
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
