import type { CatalogAlbum } from '../lib/catalog'
import { IconArrowUpRight, IconBookmark, IconCheck, IconNote, IconRefresh } from './Icons'

type Props = {
  album: CatalogAlbum
  reason?: string
  label?: string
  variant?: 'feed' | 'featured'
  saved: boolean
  heard: boolean
  busy?: boolean
  onChange?: () => void
  onDetails?: () => void
  onSave: () => void
  onHeard: () => void
  onOpen: () => void
}

export function AlbumCard({
  album,
  reason,
  label,
  variant = 'feed',
  saved,
  heard,
  busy = false,
  onChange,
  onDetails,
  onSave,
  onHeard,
  onOpen,
}: Props) {
  const artistLine = album.artists.join(', ')
  const meta = [album.year, album.kind === 'ep' ? 'EP' : 'Album', album.genre].filter(Boolean).join(' · ')
  const spotifyHref = album.spotifyUrl ?? `https://open.spotify.com/search/${encodeURIComponent(`${album.title} ${artistLine}`)}`

  return (
    <article className={`album-card album-card-${variant}`}>
      <button className="album-main" type="button" onClick={onDetails} aria-label={`Lihat detail ${album.title} oleh ${artistLine}`}>
      <div className="album-cover-wrap">
        {album.coverUrl ? (
          <img
            className="album-cover"
            src={album.coverUrl}
            alt={`Sampul ${album.title} oleh ${artistLine}`}
            width={320}
            height={320}
            loading="lazy"
            draggable={false}
          />
        ) : (
          <div className="album-cover album-cover-empty" aria-hidden="true">
            <IconNote size={28} />
          </div>
        )}
      </div>

      <div className="album-card-body">
        {label && <p className="album-label">{label}</p>}
        <h3 className="album-card-title">{album.title}</h3>
        <p className="album-card-artist">{artistLine}</p>
        <p className="album-card-meta">{meta}</p>
        {reason && <p className="album-card-reason">{reason}</p>}
      </div>
      </button>

      <div className="album-card-actions">
        <a
          className="btn btn-primary btn-small album-open"
          href={spotifyHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onOpen}
        >
          Buka Spotify
          <IconArrowUpRight size={15} />
        </a>
        <div className="tool-row">
          <button
            className={`tool-btn${saved ? ' tool-btn-active' : ''}`}
            type="button"
            onClick={onSave}
            aria-pressed={saved}
            aria-label={saved ? `Hapus ${album.title} dari koleksi` : `Simpan ${album.title}`}
            title={saved ? 'Tersimpan' : 'Simpan'}
          >
            <IconBookmark size={15} filled={saved} />
            <span>{saved ? 'Tersimpan' : 'Simpan'}</span>
          </button>
          <button
            className={`tool-btn${heard ? ' tool-btn-active' : ''}`}
            type="button"
            onClick={onHeard}
            aria-pressed={heard}
            aria-label={heard ? `${album.title} sudah didengar` : `Tandai ${album.title} sudah didengar`}
            title="Sudah didengar"
          >
            <IconCheck size={15} />
            <span>Didengar</span>
          </button>
          {onChange && (
            <button
              className="tool-btn"
              type="button"
              onClick={onChange}
              disabled={busy}
              aria-label={`Ganti ${album.title}`}
              title="Ganti"
            >
              {busy ? <span className="spinner" aria-hidden="true" /> : <IconRefresh size={15} />}
              <span>Ganti</span>
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
