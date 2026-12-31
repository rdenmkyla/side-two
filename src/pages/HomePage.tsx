import { useEffect, useMemo, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { NoteSheet } from '../components/NoteSheet'
import { IconArrowLeft, IconArrowUpRight, IconBookmark, IconCheck, IconChevronRight, IconNote } from '../components/Icons'
import {
  catalogToAlbum,
  dailyIndexForDate,
  dateKey,
  formatDate,
  loadCatalog,
  type CatalogAlbum,
  type CatalogData,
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
import { haptic, showToast } from '../lib/toast'

type GeneratorState = { date: string; indices: number[] }

export function HomePage() {
  const [date] = useState(() => new Date())
  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [stack, setStack] = useState<number[]>([])
  const [pos, setPos] = useState(0)
  const [store, setStore] = useState<Store>(() => readStore())
  const [detailOpen, setDetailOpen] = useState(false)
  const [noteAlbum, setNoteAlbum] = useState<CatalogAlbum | null>(null)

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
        if (data.albums.length === 0) throw new Error('empty-catalog')
        setCatalog(data)
        const total = data.albums.length
        let restored: number[] | null = null
        try {
          const raw = sessionStorage.getItem('side-two:generator')
          if (raw) {
            const parsed = JSON.parse(raw) as { date?: string; indices?: unknown }
            if (parsed.date === dateKey(date) && Array.isArray(parsed.indices)) {
              const indices = parsed.indices.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < total,
              )
              if (indices.length > 0) restored = indices
            }
          }
        } catch {
          restored = null
        }
        if (restored) {
          setStack(restored)
          setPos(restored.length - 1)
        } else {
          setStack([dailyIndexForDate(total, date)])
          setPos(0)
        }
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
  }, [retryTick, date])

  useEffect(() => {
    if (stack.length === 0) return
    try {
      sessionStorage.setItem(
        'side-two:generator',
        JSON.stringify({ date: dateKey(date), indices: stack } satisfies GeneratorState),
      )
    } catch {
      // abaikan
    }
  }, [stack, date])

  const currentEntry = catalog && stack[pos] !== undefined ? catalog.albums[stack[pos]] : undefined
  const album = useMemo(() => (currentEntry ? catalogToAlbum(currentEntry) : null), [currentEntry])
  const entry: Entry | undefined = album ? store.entries[album.id] : undefined
  const queued = entry?.status === 'queued'
  const heard = entry?.status === 'heard'

  function skip() {
    if (!catalog || catalog.albums.length < 2) return
    const total = catalog.albums.length
    const current = stack[pos] ?? 0
    const recent = new Set(stack.slice(Math.max(0, pos - 3), pos + 1))
    let next = (current + 1) % total
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const candidate = Math.floor(Math.random() * total)
      if (candidate !== current && !recent.has(candidate)) {
        next = candidate
        break
      }
    }
    setStack((prev) => [...prev.slice(0, pos + 1), next])
    setPos(pos + 1)
    setDetailOpen(false)
    haptic(6)
  }

  function goBack() {
    if (pos <= 0) return
    setPos(pos - 1)
    setDetailOpen(false)
    haptic(6)
  }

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
    if (target.id === album?.id) skip()
  }

  const todayLabel = useMemo(() => formatDate(date), [date])

  return (
    <div className="shell shell-home">
      <header className="topbar">
        <Brand />
      </header>

      <main className="main home-main">
        {loading ? (
          <section className="generator generator-skeleton" aria-busy="true">
            <div className="skeleton gen-cover-skeleton" />
            <div className="skeleton gen-line gen-line-title" />
            <div className="skeleton gen-line gen-line-short" />
            <div className="skeleton gen-button gen-button-primary" />
            <div className="gen-secondary">
              <div className="skeleton gen-button" />
              <div className="skeleton gen-button" />
            </div>
            <div className="gen-nav">
              <div className="skeleton gen-button" />
              <div className="skeleton gen-button" />
            </div>
          </section>
        ) : error ? (
          <div className="empty">
            <h1 className="empty-title">Katalog belum termuat</h1>
            <p className="empty-text">{error}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRetryTick((n) => n + 1)}>
              Coba lagi
            </button>
          </div>
        ) : currentEntry && album ? (
          <section className="generator" aria-label="Rekomendasi album hari ini">
            <div className="gen-head">
              <p className="eyebrow">Rekomendasi hari ini</p>
              <span className="gen-date">{todayLabel}</span>
            </div>

            <button
              className="gen-cover-btn"
              type="button"
              onClick={() => setDetailOpen(true)}
              aria-label={`Lihat detail ${album.title} oleh ${album.artists.join(', ')}`}
            >
              {album.coverUrl ? (
                <img className="gen-cover" src={album.coverUrl} alt={`Sampul ${album.title}`} width={480} height={480} />
              ) : (
                <span className="gen-cover gen-cover-empty" aria-hidden="true">
                  <IconNote size={40} />
                </span>
              )}
            </button>

            <div className="gen-info">
              <h1 className="gen-title">{album.title}</h1>
              <p className="gen-artist">{album.artists.join(', ')}</p>
              <p className="gen-meta">
                {[
                  currentEntry.year,
                  currentEntry.kind === 'ep' ? 'EP' : 'Album',
                  currentEntry.genres.slice(0, 2).join(', '),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="gen-actions">
              <a
                className="btn btn-primary btn-block"
                href={album.spotifyUrl ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                Buka Spotify
                <IconArrowUpRight size={18} />
              </a>
              <div className="gen-secondary">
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

            <div className="gen-nav">
              <button className="btn btn-secondary btn-small" type="button" onClick={goBack} disabled={pos === 0}>
                <IconArrowLeft size={16} />
                Back
              </button>
              <button className="btn btn-secondary btn-small" type="button" onClick={skip}>
                Skip
                <IconChevronRight size={16} />
              </button>
            </div>
          </section>
        ) : null}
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
