import type { Recommendation, RecommendationMode } from '../lib/recommend'

const MODE_LABEL: Record<RecommendationMode, string> = {
  similar: 'Sesuai Selera',
  explore: 'Eksplorasi Genre',
}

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
}: Props) {
  const { album, reason, mode } = recommendation
  const artistLine = album.artists.join(', ')
  const meta = [album.year, album.genre].filter((value): value is string => Boolean(value))

  return (
    <section className="panel">
      <span className="mode-tag">{MODE_LABEL[mode]}</span>

      <article className="album-card">
        {album.coverUrl ? (
          <img
            className="album-cover"
            src={album.coverUrl}
            alt={`Sampul ${album.title} oleh ${artistLine}`}
            width={640}
            height={640}
          />
        ) : (
          <div className="album-cover album-cover-empty" aria-hidden="true" />
        )}

        {meta.length > 0 && <p className="album-meta">{meta.join(' · ')}</p>}
        <h1 className="album-title">{album.title}</h1>
        <p className="album-artist">{artistLine}</p>
        <p className="album-reason">{reason}</p>
      </article>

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
            className={`chip action-chip${saved ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={saved}
            onClick={onToggleSaved}
            disabled={busy}
          >
            {saved ? 'Tersimpan' : 'Simpan'}
          </button>
          <button
            className={`chip action-chip${heard ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={heard}
            onClick={onToggleHeard}
            disabled={busy}
          >
            Sudah Didengar
          </button>
          <button
            className={`chip action-chip${liked ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={liked}
            onClick={onToggleLiked}
            disabled={busy}
          >
            {liked ? 'Disukai' : 'Suka'}
          </button>
          <button
            className={`chip action-chip${disliked ? ' chip-active' : ''}`}
            type="button"
            aria-pressed={disliked}
            onClick={onToggleDisliked}
            disabled={busy}
          >
            Tidak Suka
          </button>
        </div>

        <button className="btn btn-secondary btn-block" type="button" onClick={onChange} disabled={busy || exhausted}>
          {busy ? 'Mencari album lain...' : exhausted ? 'Rekomendasi habis' : 'Ganti Rekomendasi'}
        </button>
        <button className="btn btn-text" type="button" onClick={onBack} disabled={busy}>
          Ubah Pilihan
        </button>
      </div>
    </section>
  )
}