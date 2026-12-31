import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { NoteSheet } from '../components/NoteSheet'
import { IconArrowLeft, IconChevronRight, IconClose, IconNote, IconSearch } from '../components/Icons'
import {
  catalogToAlbum,
  genreCounts,
  genreEntries,
  loadCatalog,
  searchCatalog,
  type CatalogAlbum,
  type CatalogData,
  type CatalogEntry,
} from '../lib/catalog'
import {
  markHeard,
  readStore,
  removeEntry,
  restoreEntry,
  toggleQueued,
  updateNote,
  type Entry,
  type Rating,
  type Store,
} from '../lib/storage'
import { useOverlayBack } from '../lib/useBack'
import { haptic, showToast } from '../lib/toast'

function AlbumRow({ entry, onOpen }: { entry: CatalogEntry; onOpen: () => void }) {
  const meta = [entry.artist, entry.year, entry.kind === 'ep' ? 'EP' : 'Album'].filter(Boolean).join(' · ')
  return (
    <li>
      <button className="album-row" type="button" onClick={onOpen} aria-label={`Lihat detail ${entry.title} oleh ${entry.artist}`}>
        <span className="album-row-cover">
          {entry.coverUrl ? (
            <img src={entry.coverUrl} alt="" width={64} height={64} loading="lazy" />
          ) : (
            <IconNote size={24} />
          )}
        </span>
        <span className="album-row-body">
          <span className="album-row-title">{entry.title}</span>
          <span className="album-row-meta">{meta}</span>
        </span>
        <IconChevronRight size={18} />
      </button>
    </li>
  )
}

export function ExplorePage() {
  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [query, setQuery] = useState('')
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null)
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [noteAlbum, setNoteAlbum] = useState<CatalogAlbum | null>(null)
  const [store, setStore] = useState<Store>(() => readStore())

  const closeGenre = useCallback(() => {
    setSelectedGenre(null)
    window.scrollTo({ top: 0 })
  }, [])
  const closeGenreBack = useOverlayBack(Boolean(selectedGenre), closeGenre)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const data = await loadCatalog()
        if (cancelled) return
        setCatalog(data)
      } catch {
        if (cancelled) return
        setError('Katalog belum bisa dimuat. Periksa koneksi lalu coba lagi.')
        setCatalog(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [retryTick])

  const trimmed = query.trim()
  const searching = trimmed.length >= 2
  const searchResult = useMemo(
    () => (catalog && searching ? searchCatalog(catalog, trimmed) : { items: [], total: 0 }),
    [catalog, trimmed, searching],
  )
  const counts = useMemo(() => (catalog ? genreCounts(catalog) : new Map<string, number>()), [catalog])
  const genreAlbums = useMemo(
    () => (catalog && selectedGenre ? genreEntries(catalog, selectedGenre) : []),
    [catalog, selectedGenre],
  )

  function openAlbum(entry: CatalogEntry) {
    haptic(6)
    setDetailAlbum(catalogToAlbum(entry))
  }

  function openGenre(genre: string) {
    haptic(6)
    setSelectedGenre(genre)
    window.scrollTo({ top: 0 })
  }

  const detailEntry: Entry | undefined = detailAlbum ? store.entries[detailAlbum.id] : undefined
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

  const genres = catalog ? [...catalog.genres].sort((a, b) => a.localeCompare(b)) : []

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main">
        {selectedGenre ? (
          <section className="genre-view">
            <button className="back-row" type="button" onClick={closeGenreBack}>
              <IconArrowLeft size={18} />
              Kembali
            </button>
            <div className="today-head">
              <p className="eyebrow">Genre</p>
              <h1 className="page-title">{selectedGenre}</h1>
              <p className="muted">
                {genreAlbums.length} album &amp; EP
              </p>
            </div>
            {genreAlbums.length === 0 ? (
              <div className="empty">
                <h2 className="empty-title">Belum ada album</h2>
                <p className="empty-text">Genre ini belum memiliki album atau EP.</p>
                <button className="btn btn-primary" type="button" onClick={closeGenreBack}>
                  Kembali
                </button>
              </div>
            ) : (
              <ul className="album-list" aria-label={`Album dan EP genre ${selectedGenre}`}>
                {genreAlbums.map((entry) => (
                  <AlbumRow key={entry.id} entry={entry} onOpen={() => openAlbum(entry)} />
                ))}
              </ul>
            )}
          </section>
        ) : (
          <>
            <section className="search-hero">
              <h1 className="page-title">Cari</h1>
              <div className="search-box">
                <IconSearch size={20} />
                <input
                  className="search-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari album, EP, atau genre"
                  aria-label="Cari album, EP, atau genre"
                  enterKeyHint="search"
                  autoComplete="off"
                  spellCheck={false}
                />
                {query && (
                  <button className="search-clear" type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">
                    <IconClose size={16} />
                  </button>
                )}
              </div>
            </section>

            {loading ? (
              <ul className="album-list" aria-busy="true">
                {[0, 1, 2, 3].map((item) => (
                  <li className="album-row album-row-skeleton" key={item}>
                    <span className="skeleton album-row-cover" />
                    <span className="album-row-body">
                      <span className="skeleton album-skeleton-line" />
                      <span className="skeleton album-skeleton-line album-skeleton-line-short" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : error ? (
              <div className="empty" role="alert">
                <h2 className="empty-title">Katalog belum termuat</h2>
                <p className="empty-text">{error}</p>
                <button className="btn btn-primary" type="button" onClick={() => setRetryTick((n) => n + 1)}>
                  Coba lagi
                </button>
              </div>
            ) : query.trim().length > 0 && !searching ? (
              <p className="search-hint">Ketik minimal 2 huruf.</p>
            ) : searching ? (
              <section className="search-results" aria-label="Hasil pencarian album dan EP">
                {searchResult.items.length === 0 ? (
                  <div className="empty">
                    <h2 className="empty-title">Tidak ditemukan</h2>
                    <p className="empty-text">Tidak ada album atau EP yang cocok.</p>
                    <button className="btn btn-primary" type="button" onClick={() => setQuery('')}>
                      Hapus pencarian
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="result-count">
                      {searchResult.total > searchResult.items.length
                        ? `Menampilkan ${searchResult.items.length} dari ${searchResult.total} album & EP`
                        : `${searchResult.total} album & EP`}
                    </p>
                    <ul className="album-list">
                      {searchResult.items.map((entry) => (
                        <AlbumRow key={entry.id} entry={entry} onOpen={() => openAlbum(entry)} />
                      ))}
                    </ul>
                  </>
                )}
              </section>
            ) : (
              <section className="genre-section" aria-labelledby="genre-title">
                <h2 className="section-title" id="genre-title">Genre</h2>
                <ul className="genre-list">
                  {genres.map((genre) => (
                    <li key={genre}>
                      <button className="genre-row" type="button" onClick={() => openGenre(genre)}>
                        <span className="genre-name">{genre}</span>
                        <span className="genre-count">{counts.get(genre) ?? 0}</span>
                        <IconChevronRight size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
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
