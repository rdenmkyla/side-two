import { useEffect, useRef, useState } from 'react'
import type { CatalogAlbum } from '../lib/catalog'
import { getAlbumDetails } from '../lib/deezer'
import { getSpotifyAlbumDetails } from '../lib/spotifyApi'
import { hasStoredSession } from '../lib/spotifyAuth'
import { useOverlayBack } from '../lib/useBack'
import { IconArrowLeft, IconArrowUpRight, IconBookmark, IconCheck, IconNote } from './Icons'

type DetailData = {
  releaseDate: string | null
  duration: number
  tracks: { title: string; duration: number }[]
}

type Props = {
  album: CatalogAlbum
  queued: boolean
  heard: boolean
  onClose: () => void
  onSave: () => void
  onHeard: () => void
}

function formatRelease(value: string | null | undefined, year?: string | null): string {
  if (value) {
    const date = new Date(`${value}T00:00:00`)
    if (!Number.isNaN(date.getTime())) {
      try {
        return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
      } catch {
        return value
      }
    }
  }
  return year ? `Tahun ${year}` : 'Rilis belum tersedia'
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Durasi belum tersedia'
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${totalMinutes} mnt`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes > 0 ? `${hours} j ${minutes} mnt` : `${hours} j`
}

function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const minutes = Math.floor(seconds / 60)
  const rest = Math.floor(seconds % 60)
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export function AlbumDetail({ album, queued, heard, onClose, onSave, onHeard }: Props) {
  const [details, setDetails] = useState<DetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [dragY, setDragY] = useState(0)
  const dialogRef = useRef<HTMLElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const requestClose = useOverlayBack(true, onClose)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        if (album.deezerId) {
          const data = await getAlbumDetails(album.deezerId)
          if (cancelled) return
          setDetails({ releaseDate: data.releaseDate, duration: data.duration, tracks: data.tracks })
        } else if (album.spotifyId && hasStoredSession()) {
          const data = await getSpotifyAlbumDetails(album.spotifyId)
          if (cancelled) return
          setDetails({ releaseDate: data.releaseDate, duration: data.duration, tracks: data.tracks })
        } else if (!cancelled) {
          setDetails(null)
        }
      } catch {
        if (!cancelled) setDetails(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [album.deezerId, album.spotifyId])

  useEffect(() => {
    const node = dialogRef.current
    if (!node) return
    const el: HTMLElement = node
    let startY = 0
    let pulling = false
    let current = 0
    function onTouchStart(event: TouchEvent) {
      if (el.scrollTop <= 0 && event.touches.length === 1) {
        startY = event.touches[0].clientY
        pulling = true
      }
    }
    function onTouchMove(event: TouchEvent) {
      if (!pulling) return
      const dy = event.touches[0].clientY - startY
      if (dy <= 0) {
        if (current !== 0) {
          current = 0
          setDragY(0)
        }
        return
      }
      if (event.cancelable) event.preventDefault()
      current = Math.min(220, dy)
      setDragY(current)
    }
    function onTouchEnd() {
      if (!pulling) return
      pulling = false
      if (current > 110) {
        requestClose()
      } else {
        current = 0
        setDragY(0)
      }
    }
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [requestClose])

  useEffect(() => {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.offsetParent !== null)
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
      restoreFocusRef.current?.focus()
    }
  }, [requestClose])

  const artistLine = album.artists.join(', ')
  const kindLabel = album.kind === 'ep' ? 'EP' : 'Album'
  const releaseDate = details?.releaseDate ?? album.releaseDate ?? null
  const releaseLabel = formatRelease(releaseDate, album.year)
  const durationLabel = loading ? 'Memuat durasi…' : formatDuration(details?.duration ?? 0)
  const trackCount = details?.tracks.length ?? 0
  const spotifyHref = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`

  return (
    <div className="album-detail-backdrop" role="presentation" onClick={requestClose}>
      <section
        className={`album-detail${dragY > 0 ? ' album-detail-dragging' : ''}`}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={`Detail ${album.title}`}
        ref={dialogRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="album-detail-top">
          <button className="icon-btn" type="button" onClick={requestClose} aria-label="Kembali" title="Kembali">
            <IconArrowLeft size={18} />
          </button>
          <p className="album-detail-label">{kindLabel}</p>
          <span className="album-detail-spacer" aria-hidden="true" />
        </div>

        <div className="album-detail-cover-wrap">
          {album.coverUrl ? (
            <img className="album-detail-cover" src={album.coverUrl} alt={`Sampul ${album.title} oleh ${artistLine}`} width={640} height={640} />
          ) : (
            <div className="album-detail-cover album-detail-cover-empty" aria-hidden="true">
              <IconNote size={36} />
            </div>
          )}
        </div>

        <div className="album-detail-head">
          <h1 className="album-detail-title">{album.title}</h1>
          <p className="album-detail-artist">{artistLine}</p>
        </div>

        <div className="album-detail-meta">
          <span>{releaseLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{durationLabel}</span>
          {trackCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{trackCount} lagu</span>
            </>
          )}
        </div>

        <div className="album-detail-actions">
          <a
            className="btn btn-primary album-detail-primary"
            href={spotifyHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            Buka Spotify
            <IconArrowUpRight size={16} />
          </a>
          <div className="album-detail-secondary">
            <button
              className={`btn btn-secondary btn-small${queued ? ' btn-active' : ''}`}
              type="button"
              onClick={onSave}
              aria-pressed={queued}
              disabled={heard}
              aria-label={heard ? `${album.title} sudah di rak` : queued ? `Hapus ${album.title} dari Antrean` : `Simpan ${album.title} ke Antrean`}
            >
              <IconBookmark size={16} filled={queued} />
              {heard ? 'Sudah di rak' : queued ? 'Di Antrean' : 'Ke Antrean'}
            </button>
            <button className="btn btn-secondary btn-small" type="button" onClick={onHeard}>
              <IconCheck size={16} />
              {heard ? 'Ubah catatan' : 'Aku sudah dengar'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="album-detail-loading" aria-busy="true">
            <div className="skeleton album-detail-skeleton-line" />
            <div className="skeleton album-detail-skeleton-line" />
            <div className="skeleton album-detail-skeleton-line album-detail-skeleton-line-short" />
          </div>
        ) : details && details.tracks.length > 0 ? (
          <section className="track-list-section" aria-labelledby="track-list-title">
            <h2 className="section-title track-list-title" id="track-list-title">
              Daftar lagu
            </h2>
            <ol className="track-list">
              {details.tracks.map((track, index) => (
                <li className="track-row" key={`${track.title}-${index}`}>
                  <span className="track-index">{index + 1}</span>
                  <span className="track-name">{track.title}</span>
                  <span className="track-time">{formatTrackTime(track.duration)}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <p className="track-empty">Daftar lagu belum tersedia.</p>
        )}
      </section>
    </div>
  )
}
