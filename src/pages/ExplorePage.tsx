import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowLeft, IconClose, IconSearch } from '../components/Icons'
import { matchMany, type CatalogAlbum } from '../lib/catalog'
import {
  getArtistDetails,
  getArtistInfo,
  getSimilarArtists,
  searchArtists,
  type DeezerArtist,
  type DeezerRelatedArtist,
} from '../lib/deezer'
import { getTopArtists } from '../lib/spotifyApi'
import { hasStoredSession } from '../lib/spotifyAuth'
import { forgetSavedAlbum, readSavedItems, rememberSavedAlbum, toggleSaved } from '../lib/storage'
import { haptic, showToast } from '../lib/toast'

const HISTORY_KEY = 'side-two:artist-history'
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

function readHistory(): DeezerArtist[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is DeezerArtist => {
        if (!item || typeof item !== 'object') return false
        const artist = item as Partial<DeezerArtist>
        return typeof artist.id === 'string' && typeof artist.name === 'string'
      })
      .slice(0, 8)
  } catch {
    return []
  }
}

function writeHistory(items: DeezerArtist[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 8)))
  } catch {
    // abaikan
  }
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
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<DeezerArtist[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchNonce, setSearchNonce] = useState(0)
  const [selected, setSelected] = useState<DeezerArtist | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [artistCards, setArtistCards] = useState<CatalogAlbum[]>([])
  const [relatedArtists, setRelatedArtists] = useState<DeezerRelatedArtist[]>([])
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [artistHistory, setArtistHistory] = useState<DeezerArtist[]>(() => readHistory())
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

  const rememberArtist = useCallback((artist: DeezerArtist) => {
    setArtistHistory((current) => {
      const next = [artist, ...current.filter((item) => item.id !== artist.id)].slice(0, 8)
      writeHistory(next)
      return next
    })
  }, [])

  function removeHistory(id: string) {
    setArtistHistory((current) => {
      const next = current.filter((item) => item.id !== id)
      writeHistory(next)
      return next
    })
  }

  function clearHistory() {
    setArtistHistory([])
    writeHistory([])
  }

  const loadSuggested = useCallback(async () => {
    setSuggestedLoading(true)
    setSuggestedError(null)
    try {
      let artists: DeezerArtist[] = []
      if (hasStoredSession()) {
        try {
          const top = await getTopArtists(1)
          if (top[0]) {
            const similar = await getSimilarArtists(top[0].name)
            const infos = await Promise.all(
              similar.slice(0, 8).map(async (item) => {
                try {
                  return await getArtistInfo(item.id)
                } catch {
                  return { id: item.id, name: item.name, imageUrl: null }
                }
              }),
            )
            artists = infos
          }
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
        artists = found.filter((item): item is DeezerArtist => item !== null)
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
    const text = query.trim()
    const seq = searchSeq.current + 1
    searchSeq.current = seq
    const timer = window.setTimeout(async () => {
      if (text.length < 2) {
        setResults([])
        setSearching(false)
        setSearchError(null)
        return
      }
      setSearching(true)
      setSearchError(null)
      try {
        const artists = await searchArtists(text)
        if (searchSeq.current !== seq) return
        setResults(artists)
      } catch (err) {
        if (searchSeq.current !== seq) return
        setSearchError(errorText(err))
        setResults([])
      } finally {
        if (searchSeq.current === seq) setSearching(false)
      }
    }, text.length < 2 ? 0 : 320)
    return () => window.clearTimeout(timer)
  }, [query, searchNonce])

  async function openArtist(artist: DeezerArtist) {
    haptic(6)
    rememberArtist(artist)
    setSelected(artist)
    setShowAllArtists(false)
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

  function backToSearch() {
    detailSeq.current += 1
    setSelected(null)
    setDetailsError(null)
    setArtistCards([])
    setRelatedArtists([])
    setLoadingDetails(false)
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
            <button className="back-btn" type="button" onClick={backToSearch}>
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
                <button className="btn btn-secondary btn-small" type="button" onClick={() => void openArtist(selected)}>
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
                    Musisi lain
                  </h2>
                </div>
                <div className="shelf-track">
                  {relatedArtists.map((artist) => (
                    <button
                      className="artist-shelf-card"
                      key={artist.id}
                      type="button"
                      onClick={() =>
                        void openArtist({
                          id: artist.id,
                          name: artist.name,
                          imageUrl: artist.imageUrl,
                          fans: artist.fans,
                        })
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
              <p className="lead">Album, EP, dan musisi berdekatan.</p>
              <div className="search-field">
                <IconSearch size={18} />
                <input
                  className="search-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setQuery('')
                      return
                    }
                    if (event.key === 'Enter' && results.length > 0) {
                      event.preventDefault()
                      void openArtist(results[0])
                    }
                  }}
                  placeholder="Nama musisi"
                  aria-label="Cari musisi"
                  autoComplete="off"
                  spellCheck={false}
                />
                {query && (
                  <button className="search-clear" type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">
                    <IconClose size={15} />
                  </button>
                )}
              </div>
            </section>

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
                    Mencari musisi…
                  </p>
                )}
                {!searching && results.length === 0 && !searchError && (
                  <p className="muted" role="status" aria-live="polite">
                    Musisi tidak ditemukan. Coba nama lain.
                  </p>
                )}
                {results.length > 0 && (
                  <ul className="artist-list" aria-label="Hasil pencarian musisi">
                    {results.map((artist) => (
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
              </>
            ) : (
              <>
                {artistHistory.length > 0 && (
                  <section className="history-section" aria-labelledby="history-title">
                    <div className="shelf-head">
                      <h2 className="section-title" id="history-title">
                        Histori pencarian
                      </h2>
                      <button className="text-btn" type="button" onClick={clearHistory}>
                        Hapus semua
                      </button>
                    </div>
                    <ul className="history-list">
                      {artistHistory.map((artist) => (
                        <li className="history-item" key={artist.id}>
                          <button className="history-main" type="button" onClick={() => void openArtist(artist)}>
                            {artist.imageUrl ? (
                              <img className="artist-avatar" src={artist.imageUrl} alt="" width={40} height={40} loading="lazy" />
                            ) : (
                              <span className="artist-avatar artist-avatar-empty" aria-hidden="true" />
                            )}
                            <span className="artist-row-name">{artist.name}</span>
                          </button>
                          <button
                            className="history-remove"
                            type="button"
                            onClick={() => removeHistory(artist.id)}
                            aria-label={`Hapus ${artist.name} dari histori`}
                            title="Hapus dari histori"
                          >
                            <IconClose size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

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
