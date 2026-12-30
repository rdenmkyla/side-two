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

const GROOVES = [138, 130, 122, 114, 106, 98, 90, 82, 74]

export function AlbumView({ recommendation, busy, exhausted, error, onOpenSpotify, onChange, onOpenTaste }: Props) {
  const { album, reason } = recommendation
  const artistLine = album.artists.join(', ')
  const meta = [album.year, album.genre].filter((value): value is string => Boolean(value))

  return (
    <section className="album" aria-label="Rekomendasi album">
      <div className="vinyl" key={album.id}>
        <svg className="vinyl-disc" viewBox="0 0 300 300" aria-hidden="true">
          <circle cx="150" cy="150" r="146" fill="#131316" />
          {GROOVES.map((r) => (
            <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="#2b2b32" strokeWidth="1" />
          ))}
          <path
            d="M 72 96 A 122 122 0 0 1 212 58"
            fill="none"
            stroke="rgba(255,255,255,0.10)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 226 210 A 122 122 0 0 1 92 244"
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="10"
            strokeLinecap="round"
          />
        </svg>
        <svg className="vinyl-arc" viewBox="0 0 300 300" aria-hidden="true">
          <circle
            cx="150"
            cy="150"
            r="147"
            fill="none"
            stroke="#8b5cf6"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="238 686"
            transform="rotate(-80 150 150)"
          />
        </svg>
        {album.coverUrl ? (
          <img
            className="vinyl-cover"
            src={album.coverUrl}
            alt={`Sampul ${album.title} oleh ${artistLine}`}
            width={120}
            height={120}
            draggable={false}
          />
        ) : (
          <div className="vinyl-cover vinyl-cover-empty" aria-hidden="true">
            <IconNote size={26} />
          </div>
        )}
        <span className="vinyl-hole" aria-hidden="true" />
        <span className="vinyl-rpm" aria-hidden="true">
          33⅓ RPM
        </span>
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