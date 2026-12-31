import { useCallback, useEffect, useState } from 'react'
import { Brand } from './components/Brand'
import { CoverArt } from './components/CoverArt'
import { IconArrowUpRight, IconShuffle } from './components/Icons'
import {
  displayYear,
  formatTodayId,
  genreLabel,
  loadAlbumPool,
  pickAlbumForDate,
  pickRandomAlbum,
  spotifyUrlFor,
  type Album,
} from './lib/albums'

export default function App() {
  const [date] = useState(() => new Date())
  const [pool, setPool] = useState<Album[] | null>(null)
  const [album, setAlbum] = useState<Album | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  useEffect(() => {
    if (window.location.pathname !== '/') window.history.replaceState({}, '', '/')
    document.title = 'Album Hari Ini - Side Two'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#f7f5f0')
  }, [])

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const albums = await loadAlbumPool()
        if (cancelled) return
        if (albums.length === 0) throw new Error('Katalog kosong')
        const daily = pickAlbumForDate(albums, date)
        setPool(albums)
        setAlbum(daily)
      } catch {
        if (cancelled) return
        setError('Katalog belum bisa dimuat. Periksa koneksi lalu coba lagi.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [retryTick, date])

  const shuffle = useCallback(() => {
    if (!pool || pool.length === 0) return
    setAlbum((current) => pickRandomAlbum(pool, current?.id))
  }, [pool])

  const dateLabel = formatTodayId(date)
  const year = album ? displayYear(album) : null
  const genre = album ? genreLabel(album) : ''
  const meta = [year, genre].filter(Boolean).join(' · ')

  return (
    <div className="app-shell">
      {!online && (
        <div className="offline-banner" role="status">
          Kamu sedang offline. Data tersimpan tetap bisa dibuka.
        </div>
      )}

      <div className="shell">
        <header className="topbar">
          <Brand />
          <span className="today-date">{dateLabel}</span>
        </header>

        <main className="main">
          {loading ? (
            <section className="today today-skeleton" aria-busy="true" aria-label="Memuat album hari ini">
              <div className="skeleton cover-skeleton" />
              <div className="skeleton line-title" />
              <div className="skeleton line-artist" />
              <div className="skeleton line-meta" />
              <div className="skeleton button-skeleton" />
              <div className="skeleton button-skeleton" />
            </section>
          ) : error ? (
            <div className="state-card" role="alert">
              <h1>Katalog belum termuat</h1>
              <p>{error}</p>
              <button className="btn btn-primary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
                Coba lagi
              </button>
            </div>
          ) : album ? (
            <section className="today" key={album.id} aria-label="Album hari ini">
              <div className="cover-wrap">
                <CoverArt src={album.coverUrl} title={album.title} className="cover" iconSize={44} eager />
              </div>

              <div className="album-info">
                <p className="eyebrow">Album hari ini</p>
                <h1 className="album-title">{album.title}</h1>
                <p className="album-artist">{album.artist}</p>
                {meta ? <p className="album-meta">{meta}</p> : null}
              </div>

              <div className="actions">
                <a
                  className="btn btn-primary"
                  href={spotifyUrlFor(album)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Buka Spotify
                  <IconArrowUpRight size={18} />
                </a>
                <button className="btn btn-secondary" type="button" onClick={shuffle}>
                  <IconShuffle size={17} />
                  Acak lagi
                </button>
              </div>
            </section>
          ) : (
            <div className="state-card">
              <h1>Belum ada album</h1>
              <p>Data album belum tersedia.</p>
              <button className="btn btn-primary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
                Coba lagi
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}