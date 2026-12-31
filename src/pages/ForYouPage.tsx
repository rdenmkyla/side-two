import { useMemo, useState } from 'react'
import { AlbumActions, type AlbumAction } from '../components/AlbumActions'
import { CoverArt } from '../components/CoverArt'
import { IconArrowLeft, IconArrowRight } from '../components/Icons'
import { albumMeta } from '../lib/format'
import type { LibraryAlbum, LibraryData } from '../lib/library'
import { hasTaste, recommendAlbums, type Profile } from '../lib/recommend'

type Props = {
  library: LibraryData
  profile: Profile
  date: Date
  onOpenAlbum: (album: LibraryAlbum) => void
  onAction: (album: LibraryAlbum, action: AlbumAction) => void
}

export function ForYouPage({ library, profile, date, onOpenAlbum, onAction }: Props) {
  const [index, setIndex] = useState(0)
  const recommendations = useMemo(() => recommendAlbums(library, profile, date, 12), [library, profile, date])
  const total = recommendations.length
  const currentIndex = total === 0 ? 0 : Math.min(index, total - 1)
  const hero = recommendations[currentIndex]
  const upNext = useMemo(() => {
    if (total <= 1) return []
    return [...recommendations.slice(currentIndex + 1), ...recommendations.slice(0, currentIndex)].slice(0, 8)
  }, [recommendations, currentIndex, total])
  const liked = useMemo(() => new Set(profile.liked), [profile.liked])
  const queued = useMemo(() => new Set(profile.queue), [profile.queue])
  const collected = useMemo(() => new Set(profile.collection), [profile.collection])

  return (
    <section className="page-section" aria-labelledby="for-you-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Personalized picks</p>
          <h1 className="page-title" id="for-you-title">
            For You
          </h1>
        </div>
        <span className={`taste-pill${hasTaste(profile) ? '' : ' taste-pill-muted'}`}>
          {profile.genres.length > 0 ? profile.genres.slice(0, 2).join(' / ') : hasTaste(profile) ? 'Your taste' : 'Curated'}
        </span>
      </div>

      {hero ? (
        <>
          <article className="hero-card" key={hero.album.id}>
            <button
              className="hero-main"
              type="button"
              onClick={() => onOpenAlbum(hero.album)}
              aria-label={`Open ${hero.album.title} by ${hero.album.artist}`}
            >
              <CoverArt src={hero.album.coverUrl} title={hero.album.title} className="hero-cover" iconSize={28} eager />
              <span className="hero-body">
                {hero.album.bestRank ? <span className="rank-pill">#{hero.album.bestRank} Best Albums</span> : null}
                <span className="hero-title">{hero.album.title}</span>
                <span className="hero-artist">{hero.album.artist}</span>
                <span className="hero-meta">{albumMeta(hero.album)}</span>
              </span>
            </button>

            <AlbumActions
              liked={liked.has(hero.album.id)}
              queued={queued.has(hero.album.id)}
              collected={collected.has(hero.album.id)}
              onAction={(action) => onAction(hero.album, action)}
            />

            <div className="pager-row">
              <button
                className="btn btn-secondary pager-btn"
                type="button"
                onClick={() => setIndex(Math.max(0, currentIndex - 1))}
                disabled={currentIndex === 0}
              >
                <IconArrowLeft size={15} />
                Back
              </button>
              <span className="pager-count" aria-live="polite">
                {currentIndex + 1} / {total}
              </span>
              <button
                className="btn btn-secondary pager-btn"
                type="button"
                onClick={() => setIndex(Math.min(total - 1, currentIndex + 1))}
                disabled={currentIndex >= total - 1}
              >
                Next
                <IconArrowRight size={15} />
              </button>
            </div>
          </article>

          {upNext.length > 0 && (
            <div className="upnext-section">
              <div className="upnext-head">
                <h2 className="section-title">Up Next</h2>
                <span className="muted small">Tap an album to open</span>
              </div>
              <ul className="upnext-scroll">
                {upNext.map((item, tileIndex) => (
                  <li key={item.album.id} className="upnext-item" style={{ animationDelay: `${Math.min(tileIndex, 7) * 32}ms` }}>
                    <button
                      className="tile"
                      type="button"
                      onClick={() => onOpenAlbum(item.album)}
                      aria-label={`Open ${item.album.title} by ${item.album.artist}`}
                    >
                      <span className="tile-cover-wrap">
                        <CoverArt src={item.album.coverUrl} title={item.album.title} className="tile-cover" iconSize={22} />
                        {item.album.bestRank ? <span className="tile-rank">#{item.album.bestRank}</span> : null}
                      </span>
                      <span className="tile-title">{item.album.title}</span>
                      <span className="tile-artist">{item.album.artist}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className="empty">
          <h2 className="empty-title">No new recommendations</h2>
          <p className="empty-text">Reset your taste in You or browse Best Albums to find something new.</p>
        </div>
      )}
    </section>
  )
}