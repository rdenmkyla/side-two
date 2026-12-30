import type { Recommendation } from '../lib/recommend'
import { IconArrowUpRight, IconNote, IconRefresh } from './Icons'

type Props = {
  recommendation: Recommendation
  busy: boolean
  exhausted: boolean
  error: string | null
  onOpenSpotify: () => void
  onChange: () => void
  onOpenTaste: () => void
}

export function AlbumView({ recommendation, busy, exhausted, error, onOpenSpotify, onChange, onOpenTaste }: Props) {
  const { album, reason } = recommendation
  const artistLine = album.artists.join(', ')
  const meta = [album.year, album.genre].filter((value): value is string => Boolean(value))

  return (
    <section className="album" aria-label="Rekomendasi album">
      <div className="album-frame" key={album.id}>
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
          <div className="album-cover album-cover-empty" aria-hidden="true">
            <IconNote size={30} />
          </div>
        )}
      </div>

      <div className="album-head">
        <h1 className="album-title">{album.title}</h1>
        <p className="album-artist">{artistLine}</p>
        {meta.length > 0 && <p className="album-meta">{meta.join(' · ')}</p>}
      </div>

      <p className="reason-card">{reason}</p>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      <div className="dock">
        <button
          className="dock-btn"
          type="button"
          onClick={onChange}
          disabled={busy || exhausted}
          aria-label="Ganti album"
          title="Ganti album"
        >
          {busy ? <span className="spinner" aria-hidden="true" /> : <IconRefresh size={17} />}
          <span>{busy ? 'Mencari…' : exhausted ? 'Habis' : 'Ganti'}</span>
        </button>
        <a
          className="dock-primary"
          href={album.spotifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onOpenSpotify}
        >
          Buka di Spotify
          <IconArrowUpRight size={17} />
        </a>
      </div>

      <button className="taste-link" type="button" onClick={onOpenTaste} disabled={busy}>
        Ubah selera
      </button>
    </section>
  )
}