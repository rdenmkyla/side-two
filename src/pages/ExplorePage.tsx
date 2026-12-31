import { useCallback, useEffect, useRef, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { NoteSheet } from '../components/NoteSheet'
import { IconArrowLeft, IconArrowUpRight, IconChevronRight, IconClose, IconNote, IconSearch } from '../components/Icons'
import { deezerToCatalog, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import {
  getArtistPage,
  searchArtists,
  type ArtistPageData,
  type DeezerAlbum,
  type DeezerArtist,
  type SimilarArtistInfo,
} from '../lib/deezer'
import { getTopArtists, type SpotifyArtist } from '../lib/spotifyApi'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import { markHeard, readStore, removeEntry, restoreEntry, toggleQueued, updateNote, type Rating } from '../lib/storage'
import { useOverlayBack } from '../lib/useBack'
import { haptic, showToast } from '../lib/toast'

function formatFans(fans: number): string {
  if (fans >= 1_000_000) return `${(fans / 1_000_000).toFixed(1).replace('.', ',')} jt pendengar`
  if (fans >= 1_000) return `${Math.round(fans / 1_000)} rb pendengar`
  return `${fans} pendengar`
}

function friendlyError(err: unknown, fallback: string): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'Kamu sedang offline. Sambungkan internet lalu coba lagi.'
  }
  if (
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as { message?: unknown }).message === 'string'
  ) {
    const message = (err as { message: string }).message
    if (message.length > 0 && message.length <= 120) return message
  }
  return fallback
}

function toCatalog(album: DeezerAlbum): CatalogAlbum {
  return withSearchLink(deezerToCatalog(album))
}

function spotifyHrefFor(album: DeezerAlbum): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${album.artist}`)}`
}

function sortNewest(albums: DeezerAlbum[]): DeezerAlbum[] {
  return [...albums].sort((left, right) =>
    (right.releaseDate ?? right.year ?? '').localeCompare(left.releaseDate ?? left.year ?? ''),
  )
}

function Avatar({ name, imageUrl, large = false }: { name: string; imageUrl: string | null; large?: boolean }) {
  const className = large ? 'avatar avatar-lg' : 'avatar'
  if (imageUrl) {
    return <img className={className} src={imageUrl} alt="" width={large ? 64 : 48} height={large ? 64 : 48} loading="lazy" />
  }
  return (
    <span className={`${className} avatar-fallback`} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

function AlbumRow({ album, onOpen }: { album: DeezerAlbum; onOpen: () => void }) {
  const meta = [album.artist, album.year, album.kind === 'ep' ? 'EP' : 'Album'].filter(Boolean).join(' · ')
  return (
    <li>
      <button className="album-row" type="button" onClick={onOpen} aria-label={`Lihat detail ${album.title} oleh ${album.artist}`}>
        <span className="album-row-cover">
          {album.coverUrl ? (
            <img src={album.coverUrl} alt="" width={64} height={64} loading="lazy" />
          ) : (
            <IconNote size={24} />
          )}
        </span>
        <span className="album-row-body">
          <span className="album-row-title">{album.title}</span>
          <span className="album-row-meta">{meta}</span>
        </span>
      </button>
    </li>
  )
}

export function ExplorePage() {
  const [loggedIn] = useState(() => hasStoredSession())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [searchNonce, setSearchNonce] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [resultArtists, setResultArtists] = useState<DeezerArtist[]>([])
  const [topArtists, setTopArtists] = useState<SpotifyArtist[]>([])

  const [selected, setSelected] = useState<DeezerArtist | null>(null)
  const [artistNonce, setArtistNonce] = useState(0)
  const [artistLoading, setArtistLoading] = useState(false)
  const [artistError, setArtistError] = useState<string | null>(null)
  const [artistData, setArtistData] = useState<ArtistPageData | null>(null)
  const [allAlbumsOpen, setAllAlbumsOpen] = useState(false)

  const [store, setStore] = useState(() => readStore())
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [noteAlbum, setNoteAlbum] = useState<CatalogAlbum | null>(null)

  const searchSeq = useRef(0)
  const scrollBeforeRef = useRef(0)

  const closeArtist = useCallback(() => {
    setSelected(null)
    setArtistData(null)
    setArtistError(null)
    setAllAlbumsOpen(false)
    setArtistLoading(false)
    const y = scrollBeforeRef.current
    window.requestAnimationFrame(() => window.scrollTo({ top: y }))
  }, [])

  const closeAlbums = useCallback(() => {
    setAllAlbumsOpen(false)
    window.requestAnimationFrame(() => window.scrollTo({ top: 0 }))
  }, [])

  const closeArtistBack = useOverlayBack(Boolean(selected), closeArtist)
  const closeAlbumsBack = useOverlayBack(allAlbumsOpen, closeAlbums)

  // "Dari dengaranmu": maksimal 3 artis teratas Spotify jika login.
  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      try {
        const top = await getTopArtists(3, 'medium_term')
        if (!cancelled) setTopArtists(top.slice(0, 3))
      } catch {
        if (!cancelled) setTopArtists([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loggedIn])

  // Pencarian musisi dengan debounce 300ms.
  useEffect(() => {
    const text = query.trim()
    const seq = searchSeq.current + 1
    searchSeq.current = seq
    const timer = window.setTimeout(async () => {
      if (text.length < 2) {
        setResultArtists([])
        setSearching(false)
        setSearchError(null)
        return
      }
      setSearching(true)
      setSearchError(null)
      try {
        const artists = await searchArtists(text)
        if (searchSeq.current !== seq) return
        setResultArtists(artists.slice(0, 12))
      } catch (err) {
        if (searchSeq.current !== seq) return
        setSearchError(friendlyError(err, 'Pencarian gagal. Coba lagi.'))
        setResultArtists([])
      } finally {
        if (searchSeq.current === seq) setSearching(false)
      }
    }, text.length < 2 ? 0 : 300)
    return () => window.clearTimeout(timer)
  }, [query, searchNonce])

  // Muat halaman musisi: album populer, semua album (terbaru), dua musisi mirip.
  useEffect(() => {
    if (!selected) return
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setArtistLoading(true)
      setArtistError(null)
      try {
        const data = await getArtistPage(selected.id)
        if (cancelled) return
        setArtistData(data)
      } catch (err) {
        if (cancelled) return
        setArtistError(friendlyError(err, 'Halaman musisi belum bisa dimuat. Coba lagi.'))
      } finally {
        if (!cancelled) setArtistLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selected, artistNonce])

  function openArtist(artist: DeezerArtist) {
    haptic(6)
    if (!selected) scrollBeforeRef.current = window.scrollY
    setSelected(artist)
    setArtistData(null)
    setArtistError(null)
    setAllAlbumsOpen(false)
    setArtistNonce(0)
    window.scrollTo({ top: 0 })
  }

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(err instanceof AuthError ? err.message : 'Gagal membuka login Spotify. Coba lagi.')
    }
  }

  function handleTopArtist(name: string) {
    haptic(6)
    setQuery(name)
    setSearchNonce((n) => n + 1)
    window.scrollTo({ top: 0 })
  }

  function openAlbum(album: DeezerAlbum) {
    haptic(6)
    setDetailAlbum(toCatalog(album))
  }

  const detailEntry = detailAlbum ? store.entries[detailAlbum.id] : undefined
  const detailQueued = detailEntry?.status === 'queued'
  const detailHeard = detailEntry?.status === 'heard'

  function handleDetailSave() {
    if (!detailAlbum) return
    const before = store.entries[detailAlbum.id]
    const next = toggleQueued(detailAlbum)
    setStore(next)
    haptic(8)
    if (before?.status === 'queued') {
      showToast('Dihapus dari Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(restoreEntry(before)),
      })
    } else {
      showToast('Disimpan ke Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(removeEntry(detailAlbum.id)),
      })
    }
  }

  function handleDetailHeard() {
    if (!detailAlbum) return
    haptic(8)
    const target = detailAlbum
    setDetailAlbum(null)
    setNoteAlbum(target)
  }

  function finishHeard(target: CatalogAlbum, rating?: Rating, note?: string) {
    let next = markHeard(target)
    if (rating || (note && note.trim())) {
      next = updateNote(target.id, rating, note ?? '')
    }
    setStore(next)
    setNoteAlbum(null)
    showToast('Masuk ke Rak')
  }

  const trimmedQuery = query.trim()
  const showResults = trimmedQuery.length >= 2
  const sortedAlbums = artistData ? sortNewest(artistData.albums) : []
  const artistName = selected?.name ?? ''
  const artistFans = artistData?.artist.fans ?? selected?.fans

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {!loggedIn && (
            <button className="topbar-link" type="button" onClick={() => void handleLogin()}>
              Masuk
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {loginError && (
          <p className="notice" role="alert">
            {loginError}
          </p>
        )}
        {selected ? (
          allAlbumsOpen ? (
            <section className="artist-view">
              <button className="back-row" type="button" onClick={closeAlbumsBack}>
                <IconArrowLeft size={18} />
                Kembali
              </button>
              <div className="today-head">
                <p className="eyebrow">Semua album &amp; EP</p>
                <h1 className="page-title">{selected.name}</h1>
              </div>
              {sortedAlbums.length === 0 ? (
                <div className="empty">
                  <h2 className="empty-title">Belum ada album</h2>
                  <p className="empty-text">Album atau EP musisi ini belum tersedia di Deezer.</p>
                  <button className="btn btn-primary" type="button" onClick={closeAlbumsBack}>
                    Kembali
                  </button>
                </div>
              ) : (
                <ul className="album-list" aria-label={`Semua album ${selected.name}`}>
                  {sortedAlbums.map((album) => (
                    <AlbumRow key={album.id} album={album} onOpen={() => openAlbum(album)} />
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="artist-view">
              <button className="back-row" type="button" onClick={closeArtistBack}>
                <IconArrowLeft size={18} />
                Kembali
              </button>

              <div className="artist-head">
                <Avatar name={selected.name} imageUrl={artistData?.artist.imageUrl ?? selected.imageUrl} large />
                <div className="artist-head-body">
                  <p className="eyebrow">Musisi</p>
                  <h1 className="page-title">{selected.name}</h1>
                  {typeof artistFans === 'number' && artistFans > 0 && (
                    <p className="artist-fans">{formatFans(artistFans)}</p>
                  )}
                </div>
              </div>

              {artistLoading ? (
                <div className="artist-loading" aria-busy="true">
                  <div className="skeleton artist-loading-title" />
                  <div className="card artist-loading-card">
                    <div className="skeleton artist-loading-cover" />
                    <div className="skeleton artist-loading-line" />
                  </div>
                  <div className="similar-grid">
                    <div className="skeleton artist-loading-similar" />
                    <div className="skeleton artist-loading-similar" />
                  </div>
                </div>
              ) : artistError ? (
                <div className="empty" role="alert">
                  <h2 className="empty-title">Belum bisa memuat musisi</h2>
                  <p className="empty-text">{artistError}</p>
                  <button className="btn btn-primary" type="button" onClick={() => setArtistNonce((n) => n + 1)}>
                    Coba lagi
                  </button>
                </div>
              ) : artistData ? (
                <>
                  {artistData.topAlbum && (
                    <section className="pick-section" aria-labelledby="pick-title">
                      <h2 className="section-title" id="pick-title">Mulai dari album ini</h2>
                      <article className="pick-card card">
                        <button
                          className="pick-main"
                          type="button"
                          onClick={() => openAlbum(artistData.topAlbum as DeezerAlbum)}
                          aria-label={`Lihat detail ${artistData.topAlbum.title} oleh ${artistData.topAlbum.artist}`}
                        >
                          <span className="pick-cover">
                            {artistData.topAlbum.coverUrl ? (
                              <img src={artistData.topAlbum.coverUrl} alt="" width={96} height={96} loading="lazy" />
                            ) : (
                              <IconNote size={24} />
                            )}
                          </span>
                          <span className="pick-body">
                            <span className="pick-title">{artistData.topAlbum.title}</span>
                            <span className="pick-meta">
                              {[artistData.topAlbum.artist || artistName, artistData.topAlbum.year, artistData.topAlbum.kind === 'ep' ? 'EP' : 'Album']
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            <span className="pick-more">
                              Lihat detail
                              <IconChevronRight size={16} />
                            </span>
                          </span>
                        </button>
                        <a
                          className="btn btn-primary btn-block"
                          href={spotifyHrefFor(artistData.topAlbum)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Buka Spotify
                          <IconArrowUpRight size={16} />
                        </a>
                      </article>
                    </section>
                  )}

                  {artistData.similar.length > 0 && (
                    <section className="similar-section" aria-labelledby="similar-title">
                      <h2 className="section-title" id="similar-title">Mirip dengan {artistName}</h2>
                      <div className="similar-grid">
                        {artistData.similar.slice(0, 2).map((similar: SimilarArtistInfo) => (
                          <button
                            className="similar-card card"
                            key={similar.id}
                            type="button"
                            onClick={() => openArtist({ id: similar.id, name: similar.name, imageUrl: similar.imageUrl, fans: similar.fans })}
                            aria-label={`Mirip dengan ${artistName}: ${similar.name}`}
                          >
                            <Avatar name={similar.name} imageUrl={similar.imageUrl} />
                            <span className="similar-name">{similar.name}</span>
                            {typeof similar.fans === 'number' && similar.fans > 0 && (
                              <span className="similar-meta">{formatFans(similar.fans)}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {sortedAlbums.length > 0 && (
                    <button
                      className="btn btn-secondary btn-block"
                      type="button"
                      onClick={() => {
                        haptic(6)
                        setAllAlbumsOpen(true)
                        window.scrollTo({ top: 0 })
                      }}
                    >
                      Lihat semua album
                    </button>
                  )}
                </>
              ) : null}
            </section>
          )
        ) : (
          <>
            <section className="search-hero">
              <p className="eyebrow">Cari</p>
              <h1 className="page-title">Cari musisi</h1>
              <div className="search-box">
                <IconSearch size={20} />
                <input
                  className="search-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nama musisi"
                  aria-label="Cari musisi"
                  enterKeyHint="search"
                  autoComplete="off"
                  spellCheck={false}
                />
                {query && (
                  <button
                    className="search-clear"
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Hapus pencarian"
                  >
                    <IconClose size={16} />
                  </button>
                )}
              </div>
            </section>

            {showResults ? (
              <section className="search-results" aria-label="Hasil pencarian">
                {searching ? (
                  <div className="result-list" aria-busy="true">
                    {[0, 1, 2].map((item) => (
                      <div className="result-row result-skeleton" key={item}>
                        <div className="skeleton result-skeleton-avatar" />
                        <div className="result-skeleton-lines">
                          <div className="skeleton result-skeleton-line" />
                          <div className="skeleton result-skeleton-line result-skeleton-line-short" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : searchError ? (
                  <div className="empty" role="alert">
                    <h2 className="empty-title">Pencarian belum berhasil</h2>
                    <p className="empty-text">{searchError}</p>
                    <button className="btn btn-primary" type="button" onClick={() => setSearchNonce((n) => n + 1)}>
                      Coba lagi
                    </button>
                  </div>
                ) : resultArtists.length === 0 ? (
                  <div className="empty">
                    <h2 className="empty-title">Tidak ditemukan</h2>
                    <p className="empty-text">Coba nama musisi yang lain.</p>
                    <button className="btn btn-primary" type="button" onClick={() => setQuery('')}>
                      Hapus pencarian
                    </button>
                  </div>
                ) : (
                  <ul className="result-list">
                    {resultArtists.map((artist) => (
                      <li key={artist.id}>
                        <button className="result-row" type="button" onClick={() => openArtist(artist)}>
                          <Avatar name={artist.name} imageUrl={artist.imageUrl} />
                          <span className="result-body">
                            <span className="result-name">{artist.name}</span>
                            {typeof artist.fans === 'number' && artist.fans > 0 && (
                              <span className="result-meta">{formatFans(artist.fans)}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : (
              <div className="search-start">
                {loggedIn && topArtists.length > 0 && (
                  <section className="dengaran-section" aria-labelledby="dengaran-title">
                    <h2 className="section-title" id="dengaran-title">Dari dengaranmu</h2>
                    <div className="chip-row">
                      {topArtists.slice(0, 3).map((artist) => (
                        <button className="chip-btn" key={artist.id} type="button" onClick={() => handleTopArtist(artist.name)}>
                          {artist.name}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                <p className="search-hint">Ketik nama musisi untuk mulai.</p>
              </div>
            )}
          </>
        )}
      </main>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          queued={detailQueued}
          heard={detailHeard}
          onClose={() => setDetailAlbum(null)}
          onSave={handleDetailSave}
          onHeard={handleDetailHeard}
        />
      )}

      {noteAlbum && (
        <NoteSheet
          album={noteAlbum}
          mode="heard"
          onClose={() => setNoteAlbum(null)}
          onSave={(rating, note) => finishHeard(noteAlbum, rating, note)}
          onSkip={() => finishHeard(noteAlbum)}
        />
      )}
    </div>
  )
}
