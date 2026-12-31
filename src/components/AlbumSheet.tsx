import { useEffect, useRef } from 'react'
import { catalogToAlbum } from '../lib/catalog'
import type { LibraryAlbum } from '../lib/recommend'
import { useOverlayBack } from '../lib/useBack'
import { CoverArt } from './CoverArt'
import { IconArrowUpRight, IconClose, IconHeart, IconThumbDown } from './Icons'

type Props = {
  album: LibraryAlbum
  reason?: string
  liked: boolean
  disliked: boolean
  onClose: () => void
  onLike: () => void
  onDislike: () => void
}

export function AlbumSheet({ album, reason, liked, disliked, onClose, onLike, onDislike }: Props) {
  const dialogRef = useRef<HTMLElement>(null)
  const requestClose = useOverlayBack(true, onClose)
  const spotifyUrl = catalogToAlbum(album).spotifyUrl ?? '#'
  const meta = [
    album.year,
    album.kind === 'ep' ? 'EP' : 'Album',
    album.genres.slice(0, 3).join(', '),
    typeof album.nbTracks === 'number' && album.nbTracks > 0 ? `${album.nbTracks} lagu` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [requestClose])

  return (
    <div className="sheet-backdrop" role="presentation" onClick={requestClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Detail ${album.title}`}
        ref={dialogRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-top">
          <p className="sheet-label">Album</p>
          <button className="icon-btn" type="button" onClick={requestClose} aria-label="Tutup detail" title="Tutup">
            <IconClose size={18} />
          </button>
        </div>

        <div className="sheet-hero">
          <CoverArt
            coverUrl={album.coverUrl}
            title={album.title}
            className="sheet-cover"
            width={320}
            height={320}
            iconSize={44}
            eager
          />
          <div className="sheet-info">
            {album.bestRank ? (
              <p className="sheet-best">Peringkat #{album.bestRank} · 500 Album Terbaik Rolling Stone (2020)</p>
            ) : null}
            <h2 className="sheet-title">{album.title}</h2>
            <p className="sheet-artist">{album.artist}</p>
            <p className="sheet-meta">{meta}</p>
          </div>
        </div>

        {reason ? <p className="sheet-reason">{reason}</p> : null}

        <div className="sheet-actions">
          <a className="btn btn-primary btn-block" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
            Buka Spotify
            <IconArrowUpRight size={18} />
          </a>
          <div className="sheet-feedback">
            <button
              className={`btn btn-secondary feedback-btn${liked ? ' feedback-btn-like' : ''}`}
              type="button"
              onClick={onLike}
              aria-pressed={liked}
            >
              <IconHeart size={18} filled={liked} />
              {liked ? 'Disukai' : 'Suka'}
            </button>
            <button
              className={`btn btn-secondary feedback-btn${disliked ? ' feedback-btn-dislike' : ''}`}
              type="button"
              onClick={onDislike}
              aria-pressed={disliked}
            >
              <IconThumbDown size={18} filled={disliked} />
              {disliked ? 'Tidak suka' : 'Tidak suka'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}