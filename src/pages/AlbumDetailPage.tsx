import { useEffect, useMemo, useState } from 'react'
import { AlbumActionButtons, type AlbumAction } from '../components/AlbumActionButtons'
import { Brand } from '../components/Brand'
import { CoverArt } from '../components/CoverArt'
import { IconArrowLeft, IconArrowUpRight } from '../components/Icons'
import { catalogToAlbum } from '../lib/catalog'
import { getAlbumDetails, type DeezerAlbumDetails } from '../lib/deezer'
import { formatDuration, formatReleaseDate, formatTrackTime } from '../lib/format'
import type { LibraryAlbum } from '../lib/recommend'

type Props = {
  album: LibraryAlbum
  liked: boolean
  queued: boolean
  collected: boolean
  onAction: (action: AlbumAction) => void
  onBack: () => void
}

export function AlbumDetailPage({ album, liked, queued, collected, onAction, onBack }: Props) {
  const [details, setDetails] = useState<DeezerAlbumDetails | null>(null)
  const [loading, setLoading] = useState(Boolean(album.deezerId))
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const spotifyUrl = useMemo(() => catalogToAlbum(album).spotifyUrl ?? '#', [album])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled || !album.deezerId) return
      setLoading(true)
      setError(null)
      try {
        const data = await getAlbumDetails(album.deezerId)
        if (cancelled) return
        setDetails(data)
      } catch {
        if (cancelled) return
        setError('Could not load the tracklist. Check your connection and try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [album.deezerId, retryTick])

  const releaseLabel = formatReleaseDate(details?.releaseDate, album.year)
  const trackCount = details?.nbTracks ?? album.nbTracks ?? null
  const durationLabel = formatDuration(details?.duration ?? album.duration)
  const tracks = details?.tracks ?? []

  return (
    <div className="shell detail-shell">
      <header className="topbar detail-topbar">
        <button className="icon-btn" type="button" onClick={onBack} aria-label="Back" title="Back">
          <IconArrowLeft size={18} />
        </button>
        <Brand />
      </header>

      <main className="main detail-main">
        <div className="detail-cover-wrap">
          <CoverArt
            coverUrl={album.coverUrl}
            title={album.title}
            className="detail-cover"
            width={320}
            height={320}
            iconSize={44}
            eager
          />
        </div>

        <div className="detail-head">
          {album.bestRank ? (
            <span className="rank-pill">#{album.bestRank} in Rolling Stone 500 Greatest Albums</span>
          ) : null}
          <h1 className="detail-title">{album.title}</h1>
          <p className="detail-artist">{album.artist}</p>
        </div>

        <AlbumActionButtons liked={liked} queued={queued} collected={collected} onAction={onAction} />

        <dl className="meta-grid">
          <div className="meta-item">
            <dt>Release Date</dt>
            <dd>{releaseLabel}</dd>
          </div>
          <div className="meta-item">
            <dt>Artist</dt>
            <dd>{album.artist}</dd>
          </div>
          <div className="meta-item">
            <dt>Type</dt>
            <dd>{album.kind === 'ep' ? 'EP' : 'Album'}</dd>
          </div>
          <div className="meta-item">
            <dt>Genres</dt>
            <dd>{album.genres.length > 0 ? album.genres.join(', ') : 'Not available'}</dd>
          </div>
          <div className="meta-item">
            <dt>Tracks</dt>
            <dd>{trackCount ? `${trackCount} tracks` : 'Not available'}</dd>
          </div>
          <div className="meta-item">
            <dt>Duration</dt>
            <dd>{durationLabel}</dd>
          </div>
          {details?.label ? (
            <div className="meta-item meta-item-wide">
              <dt>Label</dt>
              <dd>{details.label}</dd>
            </div>
          ) : null}
        </dl>

        <a className="btn btn-primary btn-block" href={spotifyUrl} target="_blank" rel="noopener noreferrer">
          Open in Spotify
          <IconArrowUpRight size={18} />
        </a>

        <section className="tracklist-section" aria-labelledby="tracklist-title">
          <div className="section-row">
            <h2 className="section-title" id="tracklist-title">
              Tracklist
            </h2>
            {loading ? <span className="muted small">Loading...</span> : null}
          </div>

          {loading ? (
            <div className="track-skeleton-list" aria-busy="true">
              {[0, 1, 2, 3, 4].map((item) => (
                <div className="skeleton track-skeleton" key={item} />
              ))}
            </div>
          ) : error ? (
            <div className="inline-error" role="alert">
              <p>{error}</p>
              <button className="btn btn-secondary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
                Try Again
              </button>
            </div>
          ) : tracks.length > 0 ? (
            <ol className="tracklist">
              {tracks.map((track, index) => (
                <li className="track-row" key={`${track.title}-${index}`}>
                  <span className="track-index">{index + 1}</span>
                  <span className="track-name">{track.title}</span>
                  <span className="track-time">{formatTrackTime(track.duration)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">Tracklist is not available for this album.</p>
          )}
        </section>
      </main>
    </div>
  )
}