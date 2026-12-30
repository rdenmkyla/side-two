import { useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard } from '../components/AlbumCard'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowLeft, IconClose, IconSearch } from '../components/Icons'
import { matchMany, type CatalogAlbum } from '../lib/catalog'
import { getArtistDetails, searchArtists, type DeezerArtist, type DeezerArtistDetails } from '../lib/deezer'
import { readLibrary, readSavedItems, rememberSavedAlbum, forgetSavedAlbum, toggleHeard, toggleSaved, type LibraryState } from '../lib/storage'
import { haptic, showToast } from '../lib/toast'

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
  const [details, setDetails] = useState<DeezerArtistDetails | null>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [artistCards, setArtistCards] = useState<CatalogAlbum[]>([])
  const [relatedPool, setRelatedPool] = useState<CatalogAlbum[]>([])
  const [relatedAlbums, setRelatedAlbums] = useState<{ artist: DeezerArtist; albums: CatalogAlbum[]; offset: number }[]>([])
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [relatedBusy, setRelatedBusy] = useState(false)
  const searchSeq = useRef(0)
  const detailSeq = useRef(0)

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])
  const heardSet = useMemo(() => new Set(library.heard), [library.heard])

  function refresh() {
    setLibrary(readLibrary())
    setSavedItems(readSavedItems())
  }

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
    setSelected(artist)
    setDetails(null)
    setDetailsError(null)
    setArtistCards([])
    setRelatedPool([])
    setRelatedAlbums([])
    const seq = detailSeq.current + 1
    detailSeq.current = seq
    setLoadingDetails(true)
    try {
      const data = await getArtistDetails(artist.id)
      if (detailSeq.current !== seq) return
      setDetails(data)
      const sorted = [...data.albums].sort((a, b) =>
        (b.releaseDate ?? b.year ?? '').localeCompare(a.releaseDate ?? a.year ?? ''),
      )
      const own = await matchMany(sorted.slice(0, 16), 16)
      if (detailSeq.current !== seq) return
      setArtistCards(own)

      setRelatedBusy(true)
      const related = await Promise.all(
        data.relatedArtists.slice(0, 4).map(async (item) => {
          const albums = await matchMany(item.albums.slice(0, 4), 4)
          return { artist: item, albums, offset: 0 }
        }),
      )
      if (detailSeq.current !== seq) return
      const filtered = related.filter((item) => item.albums.length > 0)
      setRelatedAlbums(filtered)
      setRelatedPool(filtered.flatMap((item) => item.albums))
      setRelatedBusy(false)
    } catch (err) {
      if (detailSeq.current !== seq) return
      setDetailsError(errorText(err))
    } finally {
      if (detailSeq.current === seq) {
        setLoadingDetails(false)
        setRelatedBusy(false)
      }
    }
  }

  function backToSearch() {
    detailSeq.current += 1
    setSelected(null)
    setDetails(null)
    setDetailsError(null)
    setArtistCards([])
    setRelatedPool([])
    setRelatedAlbums([])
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

  function handleHeard(album: CatalogAlbum) {
    const wasHeard = heardSet.has(album.id)
    toggleHeard(album.id)
    refresh()
    haptic(8)
    showToast(wasHeard ? 'Ditandai belum didengar' : 'Ditandai sudah didengar')
  }

  function openAlbum(album: CatalogAlbum) {
    if (!heardSet.has(album.id)) {
      toggleHeard(album.id)
      refresh()
    }
  }

  function swapArtistAlbum(index: number) {
    const next = relatedPool[0]
    if (!next) return
    setRelatedPool((pool) => pool.slice(1))
    setArtistCards((current) => current.map((album, idx) => (idx === index ? next : album)))
  }

  function cycleRelated(index: number) {
    setRelatedAlbums((items) =>
      items.map((item, idx) =>
        idx === index ? { ...item, offset: (item.offset + 1) % Math.max(1, item.albums.length) } : item,
      ),
    )
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main explore">
        {!selected ? (
          <>
            <section className="explore-hero">
              <p className="eyebrow">Jelajah</p>
              <h1 className="page-title page-title-left">Cari musisi</h1>
              <p className="lead">
                Album, EP, dan musisi berdekatan.
              </p>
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

            {searching && (
              <p className="muted" role="status" aria-live="polite">
                Mencari musisi…
              </p>
            )}

            {!searching && query.trim().length >= 2 && results.length === 0 && !searchError && (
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
                  <div>
                    <h2 className="section-title" id="artist-albums-title">
                      Album &amp; EP
                    </h2>
                  </div>
                </div>
                <div className="featured-grid">
                  {artistCards.map((album, index) => (
                    <AlbumCard
                      key={`${album.id}-${index}`}
                      album={album}
                      saved={savedIds.has(album.id)}
                      heard={heardSet.has(album.id)}
                      onSave={() => handleSave(album)}
                      onHeard={() => handleHeard(album)}
                      onOpen={() => openAlbum(album)}
                      onChange={() => swapArtistAlbum(index)}
                      onDetails={() => setDetailAlbum(album)}
                    />
                  ))}
                </div>
                <p className="muted small-note">Terbaru dulu.</p>
              </section>
            )}

            {!loadingDetails && relatedAlbums.length > 0 && (
              <section className="detail-section" aria-labelledby="related-title">
                <div className="section-head">
                  <div>
                    <h2 className="section-title" id="related-title">
                      Musisi lain
                    </h2>
                  </div>
                </div>
                {relatedBusy && <p className="muted">Memuat musisi berdekatan…</p>}
                <div className="related-list">
                  {relatedAlbums.map((item, index) => {
                    const album = item.albums[item.offset % Math.max(1, item.albums.length)]
                    if (!album) return null
                    return (
                      <div className="related-block" key={item.artist.id}>
                        <p className="related-name">Berkaitan: {item.artist.name}</p>
                        <AlbumCard
                          album={album}
                          reason={`Berdekatan dengan ${selected.name}.`}
                          saved={savedIds.has(album.id)}
                          heard={heardSet.has(album.id)}
                          onSave={() => handleSave(album)}
                          onHeard={() => handleHeard(album)}
                          onOpen={() => openAlbum(album)}
                          onChange={() => cycleRelated(index)}
                          onDetails={() => setDetailAlbum(album)}
                        />
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {!loadingDetails && details && artistCards.length === 0 && (
              <p className="muted">Belum ada album atau EP untuk musisi ini di Deezer.</p>
            )}
          </section>
        )}
      </main>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          saved={savedIds.has(detailAlbum.id)}
          heard={heardSet.has(detailAlbum.id)}
          onClose={() => setDetailAlbum(null)}
          onSave={() => handleSave(detailAlbum)}
          onHeard={() => handleHeard(detailAlbum)}
          onOpen={() => openAlbum(detailAlbum)}
        />
      )}
    </div>
  )
}
