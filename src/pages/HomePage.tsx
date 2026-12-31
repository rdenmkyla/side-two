import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Brand } from '../components/Brand'
import { IconArrowLeft, IconArrowUpRight, IconClose, IconHistory, IconNote } from '../components/Icons'
import {
  catalogToAlbum,
  dateKey,
  formatDate,
  loadCatalog,
  type CatalogData,
  type CatalogEntry,
} from '../lib/catalog'
import {
  entriesForFilter,
  formatHistoryDate,
  pickDailyEntry,
  readFilter,
  reasonForEntry,
  shiftDate,
  writeFilter,
  type AlbumFilter,
} from '../lib/generator'
import { loadSchedule, type ScheduleDays } from '../lib/schedule'
import { haptic } from '../lib/toast'
import { useOverlayBack } from '../lib/useBack'

const FILTERS: { value: AlbumFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'album', label: 'Album' },
  { value: 'ep', label: 'EP' },
]

type GeneratorState = { date: string; filter: AlbumFilter; stack: string[] }

function HistoryThumb({ entry }: { entry: CatalogEntry }) {
  const [failed, setFailed] = useState(false)
  if (!entry.coverUrl || failed) {
    return (
      <span className="history-cover history-cover-empty" aria-hidden="true">
        <IconNote size={20} />
      </span>
    )
  }
  return (
    <img
      className="history-cover"
      src={entry.coverUrl}
      alt=""
      width={48}
      height={48}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

export function HomePage() {
  const [date] = useState(() => new Date())
  const [filter, setFilter] = useState<AlbumFilter>(() => readFilter())
  const filterRef = useRef<AlbumFilter>(filter)
  const [catalog, setCatalog] = useState<CatalogData | null>(null)
  const [schedule, setSchedule] = useState<ScheduleDays | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [stack, setStack] = useState<string[]>([])
  const [pos, setPos] = useState(0)
  const [failedCoverId, setFailedCoverId] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const [data, scheduleDays] = await Promise.all([loadCatalog(), loadSchedule()])
        if (cancelled) return
        if (data.albums.length === 0) throw new Error('empty-catalog')
        const activeFilter = filterRef.current
        const daily = pickDailyEntry(data, date, activeFilter, scheduleDays)
        let restored: string[] | null = null
        if (daily) {
          try {
            const raw = sessionStorage.getItem('side-two:generator')
            if (raw) {
              const parsed = JSON.parse(raw) as { date?: string; filter?: AlbumFilter; stack?: unknown }
              if (parsed.date === dateKey(date) && parsed.filter === activeFilter && Array.isArray(parsed.stack)) {
                const ids = parsed.stack.filter((id): id is string => typeof id === 'string')
                const valid = ids.length > 0 && ids[0] === daily.id && ids.every((id) => data.albums.some((entry) => entry.id === id))
                if (valid) restored = ids
              }
            }
          } catch {
            restored = null
          }
        }
        setCatalog(data)
        setSchedule(scheduleDays)
        if (restored) {
          setStack(restored)
          setPos(restored.length - 1)
        } else {
          setStack(daily ? [daily.id] : [])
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
    if (!catalog || stack.length === 0) return
    try {
      sessionStorage.setItem(
        'side-two:generator',
        JSON.stringify({ date: dateKey(date), filter, stack } satisfies GeneratorState),
      )
    } catch {
      // abaikan
    }
  }, [stack, date, filter, catalog])

  const currentEntry = useMemo(() => {
    const id = stack[pos]
    if (!catalog || !id) return undefined
    return catalog.albums.find((entry) => entry.id === id)
  }, [catalog, stack, pos])

  const album = useMemo(() => (currentEntry ? catalogToAlbum(currentEntry) : null), [currentEntry])

  const todayLabel = useMemo(() => formatDate(date), [date])

  const historyItems = useMemo(() => {
    if (!catalog) return []
    const items: { key: string; date: Date; entry: CatalogEntry }[] = []
    for (let offset = 0; offset < 7; offset += 1) {
      const day = shiftDate(date, -offset)
      const entry = pickDailyEntry(catalog, day, filter, schedule)
      if (entry) items.push({ key: dateKey(day), date: day, entry })
    }
    return items
  }, [catalog, date, filter, schedule])

  const closeHistory = useCallback(() => setHistoryOpen(false), [])
  const requestHistoryBack = useOverlayBack(historyOpen, closeHistory)

  useEffect(() => {
    if (!historyOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') requestHistoryBack()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [historyOpen, requestHistoryBack])

  function changeFilter(next: AlbumFilter) {
    if (next === filter) return
    setFilter(next)
    filterRef.current = next
    writeFilter(next)
    haptic(6)
    if (!catalog) return
    const daily = pickDailyEntry(catalog, date, next, schedule)
    setStack(daily ? [daily.id] : [])
    setPos(0)
  }

  function skip() {
    if (!catalog) return
    const pool = entriesForFilter(catalog, filter)
    if (pool.length < 2 || !currentEntry) return
    const recent = new Set(stack.slice(Math.max(0, pos - 3), pos + 1))
    let next = pool.find((entry) => entry.id !== currentEntry.id && !recent.has(entry.id)) ?? pool[0]
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const candidate = pool[Math.floor(Math.random() * pool.length)]
      if (candidate && candidate.id !== currentEntry.id && !recent.has(candidate.id)) {
        next = candidate
        break
      }
    }
    setStack((prev) => [...prev.slice(0, pos + 1), next.id])
    setPos(pos + 1)
    haptic(6)
  }

  function goBack() {
    if (pos <= 0) return
    setPos(pos - 1)
    haptic(6)
  }

  const showCover = Boolean(album?.coverUrl) && failedCoverId !== currentEntry?.id
  const activeFilterLabel = FILTERS.find((item) => item.value === filter)?.label ?? 'Semua'
  const canSkip = catalog ? entriesForFilter(catalog, filter).length >= 2 : false

  return (
    <div className="shell shell-home">
      <header className="topbar">
        <Brand />
        <span className="today-date">{todayLabel}</span>
      </header>

      <main className="main home-main">
        {loading ? (
          <section className="generator generator-skeleton" aria-busy="true" aria-label="Memuat album hari ini">
            <div className="skeleton gen-filter-skeleton" />
            <div className="skeleton gen-cover-skeleton" />
            <div className="gen-info">
              <div className="skeleton gen-line gen-line-title" />
              <div className="skeleton gen-line gen-line-short" />
              <div className="skeleton gen-line gen-line-meta" />
            </div>
            <div className="skeleton gen-line gen-line-reason" />
            <div className="skeleton gen-button gen-button-primary" />
            <div className="skeleton gen-button" />
            <div className="gen-bottom">
              <div className="skeleton gen-button gen-button-history" />
              <div className="skeleton gen-button gen-button-icon" />
            </div>
          </section>
        ) : error ? (
          <div className="empty" role="alert">
            <h1 className="empty-title">Katalog belum termuat</h1>
            <p className="empty-text">{error}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRetryTick((n) => n + 1)}>
              Coba lagi
            </button>
          </div>
        ) : currentEntry && album ? (
          <section className="generator" aria-label="Album hari ini">
            <div className="filter" role="group" aria-label="Saring jenis rilis">
              {FILTERS.map((item) => (
                <button
                  key={item.value}
                  className={`filter-btn${filter === item.value ? ' filter-btn-active' : ''}`}
                  type="button"
                  aria-pressed={filter === item.value}
                  onClick={() => changeFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="gen-cover-wrap">
              {showCover ? (
                <img
                  className="gen-cover"
                  src={album.coverUrl ?? ''}
                  alt={`Sampul ${album.title}`}
                  width={480}
                  height={480}
                  onError={() => setFailedCoverId(currentEntry.id)}
                />
              ) : (
                <div className="gen-cover gen-cover-empty" role="img" aria-label={`Sampul ${album.title} tidak tersedia`}>
                  <IconNote size={44} />
                </div>
              )}
            </div>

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

            <p className="gen-reason">{reasonForEntry(currentEntry)}</p>

            <div className="gen-actions">
              <a
                className="btn btn-primary btn-block btn-spotify"
                href={album.spotifyUrl ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
              >
                Buka Spotify
                <IconArrowUpRight size={18} />
              </a>
              <button className="btn btn-secondary btn-block" type="button" onClick={skip} disabled={!canSkip}>
                Lewati
              </button>
            </div>

            <div className="gen-bottom">
              <button className="btn btn-secondary btn-small gen-history-btn" type="button" onClick={() => setHistoryOpen(true)}>
                <IconHistory size={16} />
                Riwayat 7 hari
              </button>
              <button
                className="icon-btn gen-prev-btn"
                type="button"
                onClick={goBack}
                disabled={pos === 0}
                aria-label="Sebelumnya"
                title="Sebelumnya"
              >
                <IconArrowLeft size={18} />
              </button>
            </div>
          </section>
        ) : (
          <div className="empty">
            <h1 className="empty-title">Belum ada album</h1>
            <p className="empty-text">Tidak ada album atau EP untuk filter {activeFilterLabel}.</p>
            <button className="btn btn-primary" type="button" onClick={() => changeFilter('all')}>
              Lihat semua
            </button>
          </div>
        )}
      </main>

      {historyOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={closeHistory}>
          <section
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-top">
              <h2 className="section-title" id="history-title">
                Riwayat 7 hari
              </h2>
              <button
                className="icon-btn"
                type="button"
                onClick={requestHistoryBack}
                aria-label="Tutup riwayat"
                title="Tutup"
                ref={closeButtonRef}
              >
                <IconClose size={18} />
              </button>
            </div>
            <ul className="history-list">
              {historyItems.map(({ key, date: itemDate, entry: itemEntry }) => (
                <li className="history-row" key={key}>
                  <HistoryThumb entry={itemEntry} />
                  <span className="history-body">
                    <span className="history-title">{itemEntry.title}</span>
                    <span className="history-meta">
                      {itemEntry.artist} · {itemEntry.kind === 'ep' ? 'EP' : 'Album'}
                    </span>
                  </span>
                  <span className="history-date">{formatHistoryDate(itemDate, date)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}