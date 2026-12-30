import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Recommendation, RecommendationMode } from '../lib/recommend'

const MODE_LABEL: Record<RecommendationMode, string> = {
  similar: 'Sesuai Selera',
  explore: 'Eksplorasi Genre',
}

const SWIPE_THRESHOLD = 84

type Props = {
  recommendation: Recommendation
  busy: boolean
  exhausted: boolean
  error: string | null
  saved: boolean
  heard: boolean
  liked: boolean
  disliked: boolean
  onToggleSaved: () => void
  onToggleHeard: () => void
  onToggleLiked: () => void
  onToggleDisliked: () => void
  onChange: () => void
  onBack: () => void
  onSelectSeed?: (artist: string) => void
}

type PointerState = {
  id: number
  startX: number
  startY: number
  axis: 'x' | 'y' | null
}

export function AlbumView({
  recommendation,
  busy,
  exhausted,
  error,
  saved,
  heard,
  liked,
  disliked,
  onToggleSaved,
  onToggleHeard,
  onToggleLiked,
  onToggleDisliked,
  onChange,
  onBack,
  onSelectSeed,
}: Props) {
  const { album, reason, mode } = recommendation
  const artistLine = album.artists.join(', ')
  const meta = [album.year, album.genre].filter((value): value is string => Boolean(value))

  const pointerRef = useRef<PointerState | null>(null)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (busy) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerRef.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, axis: null }
    setDragging(true)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture opsional; gestur tetap berfungsi tanpa itu.
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const pointer = pointerRef.current
    if (!pointer || pointer.id !== event.pointerId) return
    const dx = event.clientX - pointer.startX
    const dy = event.clientY - pointer.startY
    if (!pointer.axis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      pointer.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (pointer.axis === 'y') {
        setDragging(false)
        return
      }
    }
    if (pointer.axis !== 'x') return
    setDragX(dx)
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const pointer = pointerRef.current
    if (!pointer || pointer.id !== event.pointerId) return
    pointerRef.current = null
    setDragging(false)
    setDragX(0)
    if (pointer.axis !== 'x') return

    const dx = event.clientX - pointer.startX
    if (dx <= -SWIPE_THRESHOLD) {
      if (!busy && !exhausted) onChange()
    } else if (dx >= SWIPE_THRESHOLD) {
      if (!busy && !saved) onToggleSaved()
    }
  }

  function handlePointerCancel() {
    pointerRef.current = null
    setDragging(false)
    setDragX(0)
  }

  const saveOpacity = Math.max(0, Math.min(1, dragX / 90))
  const skipOpacity = Math.max(0, Math.min(1, -dragX / 90))
  const seedArtist = album.artists[0] ?? ''

  return (
    <section className="panel">
      <span className="mode-tag">{MODE_LABEL[mode]}</span>

      <article
        className={`album-card${dragging ? ' album-card-dragging' : ''}`}
        style={{ transform: `translateX(${dragX}px) rotate(${dragX * 0.025}deg)` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerCancel}
      >
        <div className="swipe-badge swipe-badge-save" style={{ opacity: saveOpacity }} aria-hidden="true">
          {saved ? 'Tersimpan' : 'Simpan'}
        </div>
        <div className="swipe-badge swipe-badge-skip" style={{ opacity: skipOpacity }} aria-hidden="true">
          Ganti
        </div>

        {album.coverUrl ? (
          <img
            className="album-cover"
            src={album.coverUrl}
            alt={`Sampul ${album.title} oleh ${artistLine}`}
            width={640}
            height={640}
            draggable={false}
          />
        ) : (
          <div className="album-cover album-cover-empty" aria-hidden="true" />
        )}

        <h1 className="album-title">{album.title}</h1>
        <p className="album-artist">{artistLine}</p>
        <p className="album-reason">{reason}</p>
        {meta.length > 0 && <p className="album-meta">{meta.join(' · ')}</p>}
      </article>

      {!exhausted && (
        <p className="swipe-hint" aria-hidden="true">
          Geser kiri untuk ganti · kanan untuk simpan
        </p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="album-actions">
        <a className="btn btn-primary btn-block" href={album.spotifyUrl} target="_blank" rel="noopener noreferrer">
          Buka di Spotify
        </a>

        <div className="action-grid">
          <button
            className={`chip action-chip action-chip-save${saved ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={saved}
            onClick={onToggleSaved}
            disabled={busy}
          >
            {saved ? 'Tersimpan' : 'Simpan'}
          </button>
          <button
            className={`chip action-chip action-chip-heard${heard ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={heard}
            onClick={onToggleHeard}
            disabled={busy}
          >
            Sudah Didengar
          </button>
          <button
            className={`chip action-chip action-chip-like${liked ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={liked}
            onClick={onToggleLiked}
            disabled={busy}
          >
            {liked ? 'Disukai' : 'Suka'}
          </button>
          <button
            className={`chip action-chip action-chip-dislike${disliked ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={disliked}
            onClick={onToggleDisliked}
            disabled={busy}
          >
            Tidak Suka
          </button>
        </div>

        <button className="btn btn-secondary btn-block" type="button" onClick={onChange} disabled={busy || exhausted}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Mencari album lain...
            </>
          ) : exhausted ? (
            'Rekomendasi habis'
          ) : (
            'Ganti Rekomendasi'
          )}
        </button>
        <button className="btn btn-text" type="button" onClick={onBack} disabled={busy}>
          Ubah Pilihan
        </button>
      </div>

      {!busy && (
        <div className="recent-preview">
          <p className="recent-preview-label">Dengarkan lagi</p>
          <div className="recent-preview-grid">
            {mode === 'similar' && onSelectSeed && seedArtist ? (
              <button
                type="button"
                className="chip recent-chip"
                onClick={() => onSelectSeed(seedArtist)}
                title="Dengarkan artis ini lagi"
              >
                {seedArtist}
              </button>
            ) : (
              <p className="recent-empty">Pilih genre manual untuk eksplorasi.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
