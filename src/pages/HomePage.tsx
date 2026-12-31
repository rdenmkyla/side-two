import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { NoteSheet } from '../components/NoteSheet'
import { IconArrowUpRight, IconBookmark, IconCheck, IconNote } from '../components/Icons'
import { CURATED_ALBUMS, curatedIndexForDate, type CuratedAlbum } from '../data/curated'
import { lookupAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import { compact, normalizeArtist, normalizeTitle } from '../lib/match'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import {
  listEntries,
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
import { haptic, showToast } from '../lib/toast'

function describeError(err: unknown): string {
  if (err instanceof AuthError) return err.message
  return 'Terjadi kesalahan. Coba lagi.'
}

function titleArtistKey(title: string, artist: string): string {
  return `${normalizeArtist(artist)}|${compact(normalizeTitle(title))}`
}

function albumKey(album: CatalogAlbum): string {
  return titleArtistKey(album.title, album.artists[0] ?? '')
}

export function pickTodayAlbum(store: Store, date: Date = new Date()): CuratedAlbum | null {
  const heard = new Set(listEntries(store, 'heard').map((entry) => albumKey(entry.album)))
  const start = curatedIndexForDate(date)
  for (let offset = 0; offset < CURATED_ALBUMS.length; offset += 1) {
    const candidate = CURATED_ALBUMS[(start + offset) % CURATED_ALBUMS.length]
    if (!heard.has(titleArtistKey(candidate.title, candidate.artist))) return candidate
  }
  return null
}

function formatDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
  } catch {
    return ''
  }
}

type HomeProps = {
  canInstall?: boolean
  onInstall?: () => void
  onOpenCollection?: () => void
}

export function HomePage({ canInstall = false, onInstall, onOpenCollection }: HomeProps) {
  const [loggedIn] = useState(() => hasStoredSession())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [store, setStore] = useState<Store>(() => readStore())
  const [startDate] = useState(() => new Date())
  const [curated, setCurated] = useState<CuratedAlbum | null>(() => pickTodayAlbum(readStore(), new Date()))
  const [album, setAlbum] = useState<CatalogAlbum | null>(null)
  const [loading, setLoading] = useState(Boolean(curated))
  const [error, setError] = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [noteAlbum, setNoteAlbum] = useState<CatalogAlbum | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const dateLabel = useMemo(() => formatDate(startDate), [startDate])

  const selectToday = useCallback((nextStore: Store) => {
    const next = pickTodayAlbum(nextStore, new Date())
    setCurated(next)
    if (!next) {
      setAlbum(null)
      setLoading(false)
      setError(null)
    }
  }, [])

  useEffect(() => {
    if (!curated) return
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      setFromCache(false)
      setAlbum(null)
      try {
        const found = await lookupAlbum(curated.title, curated.artist)
        const matched = await matchToSpotify(found)
        const catalog = matched ?? withSearchLink(deezerToCatalog(found))
        if (cancelled) return
        setAlbum(catalog)
        try {
          localStorage.setItem(
            'side-two:today-cache',
            JSON.stringify({ title: curated.title, artist: curated.artist, album: catalog }),
          )
        } catch {
          // abaikan
        }
      } catch {
        if (cancelled) return
        let cached: CatalogAlbum | null = null
        try {
          const raw = localStorage.getItem('side-two:today-cache')
          if (raw) {
            const parsed = JSON.parse(raw) as { title?: string; artist?: string; album?: CatalogAlbum }
            if (
              parsed.title === curated.title &&
              parsed.artist === curated.artist &&
              parsed.album &&
              typeof parsed.album.id === 'string' &&
              typeof parsed.album.title === 'string' &&
              Array.isArray(parsed.album.artists)
            ) {
              cached = parsed.album
            }
          }
        } catch {
          cached = null
        }
        if (cached) {
          setAlbum(cached)
          setFromCache(true)
          setError(null)
        } else {
          setError('Album hari ini belum bisa dimuat. Periksa koneksi lalu coba lagi.')
          setAlbum(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [curated, retryTick])

  const entry: Entry | undefined = album ? store.entries[album.id] : undefined
  const queued = entry?.status === 'queued'
  const heard = entry?.status === 'heard'

  function handleQueue() {
    if (!album) return
    const before = store.entries[album.id]
    const nextStore = toggleQueued(album)
    setStore(nextStore)
    haptic(8)
    if (before?.status === 'queued') {
      showToast('Dihapus dari Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(restoreEntry(before)),
      })
    } else {
      showToast('Disimpan ke Antrean', {
        actionLabel: 'Urungkan',
        onAction: () => setStore(removeEntry(album.id)),
      })
    }
  }

  function openNoteFor(target: CatalogAlbum) {
    haptic(8)
    setDetailOpen(false)
    setNoteAlbum(target)
  }

  function finishHeard(target: CatalogAlbum, rating?: Rating, note?: string) {
    let nextStore = markHeard(target)
    if (rating || (note && note.trim())) {
      nextStore = updateNote(target.id, rating, note ?? '')
    }
    setStore(nextStore)
    setNoteAlbum(null)
    showToast('Masuk ke Rak')
    if (target.id === album?.id) selectToday(nextStore)
  }

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  const spotifyHref = album
    ? album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${album.artists.join(', ')}`)}`
    : '#'
  const totalHeard = listEntries(store, 'heard').length

  return (
    <div className="shell">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {canInstall && onInstall && (
            <button className="topbar-link" type="button" onClick={onInstall}>
              Pasang
            </button>
          )}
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

        <section className="today" aria-labelledby="today-title">
          <div className="today-head">
            <p className="eyebrow">Hari ini · {dateLabel}</p>
            <h1 className="page-title" id="today-title">Album hari ini</h1>
          </div>

          {!curated ? (
            <div className="empty">
              <h2 className="empty-title">Daftar hari ini sudah habis</h2>
              <p className="empty-text">
                Kamu sudah mendengarkan semua {CURATED_ALBUMS.length} album kurasi. Lihat catatanmu di Rak.
              </p>
              {onOpenCollection && (
                <button className="btn btn-primary" type="button" onClick={onOpenCollection}>
                  Buka Koleksi
                </button>
              )}
            </div>
          ) : loading ? (
            <div className="today-card today-skeleton" aria-busy="true">
              <div className="skeleton today-skeleton-cover" />
              <div className="skeleton today-skeleton-line" />
              <div className="skeleton today-skeleton-line today-skeleton-line-short" />
              <div className="skeleton today-skeleton-reason" />
              <div className="skeleton today-skeleton-button" />
              <div className="today-skeleton-row">
                <div className="skeleton today-skeleton-button" />
                <div className="skeleton today-skeleton-button" />
              </div>
            </div>
          ) : error ? (
            <div className="empty" role="alert">
              <h2 className="empty-title">Belum bisa memuat album</h2>
              <p className="empty-text">{error}</p>
              <button className="btn btn-primary" type="button" onClick={() => setRetryTick((tick) => tick + 1)}>
                Coba lagi
              </button>
            </div>
          ) : album ? (
            <article className="today-card">
              <button
                className="today-cover-btn"
                type="button"
                onClick={() => setDetailOpen(true)}
                aria-label={`Lihat detail ${album.title} oleh ${album.artists.join(', ')}`}
              >
                {album.coverUrl ? (
                  <img
                    className="today-cover"
                    src={album.coverUrl}
                    alt={`Sampul ${album.title} oleh ${album.artists.join(', ')}`}
                    width={480}
                    height={480}
                  />
                ) : (
                  <span className="today-cover today-cover-empty" aria-hidden="true">
                    <IconNote size={36} />
                  </span>
                )}
              </button>

              <div className="today-body">
                <h2 className="today-title">{album.title}</h2>
                <p className="today-artist">{album.artists.join(', ')}</p>
                <p className="today-year">{album.year ?? 'Tahun belum tersedia'}</p>
                {curated.reason && <p className="today-reason">{curated.reason}</p>}
              </div>

              <div className="today-actions">
                <a
                  className="btn btn-primary btn-block"
                  href={spotifyHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Buka Spotify
                  <IconArrowUpRight size={18} />
                </a>
                <div className="today-secondary">
                  <button className="btn btn-secondary btn-small" type="button" onClick={() => openNoteFor(album)}>
                    <IconCheck size={16} />
                    Aku sudah dengar
                  </button>
                  <button
                    className={`btn btn-secondary btn-small${queued ? ' btn-active' : ''}`}
                    type="button"
                    onClick={handleQueue}
                    aria-pressed={queued}
                    disabled={heard}
                    aria-label={queued ? `Hapus ${album.title} dari Antrean` : `Simpan ${album.title} ke Antrean`}
                  >
                    <IconBookmark size={16} filled={queued} />
                    {queued ? 'Di Antrean' : 'Ke Antrean'}
                  </button>
                </div>
              </div>
            </article>
          ) : null}

          {fromCache ? (
            <p className="today-progress">Offline — menampilkan data tersimpan.</p>
          ) : totalHeard > 0 ? (
            <p className="today-progress">Sudah {totalHeard} album kamu dengarkan.</p>
          ) : null}
        </section>
      </main>

      {detailOpen && album && (
        <AlbumDetail
          album={album}
          queued={queued}
          heard={heard}
          onClose={() => setDetailOpen(false)}
          onSave={handleQueue}
          onHeard={() => openNoteFor(album)}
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
