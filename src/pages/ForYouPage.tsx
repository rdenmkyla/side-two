import { useMemo, useState } from 'react'
import { AlbumActionButtons, type AlbumAction } from '../components/AlbumActionButtons'
import { CoverArt } from '../components/CoverArt'
import { IconArrowLeft, IconArrowRight } from '../components/Icons'
import { albumMeta } from '../lib/format'
import {
  hasTaste,
  recommendAlbums,
  type LibraryAlbum,
  type LibraryData,
  type Profile,
} from '../lib/recommend'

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
    const ordered = [...recommendations.slice(currentIndex + 1), ...recommendations.slice(0, currentIndex)]
    return ordered.slice(0, 8)
  }, [recommendations, currentIndex, total])
  const likedSet = useMemo(() => new Set(profile.liked), [profile.liked])
  const queueSet = useMemo(() => new Set(profile.queue), [profile.queue])
  const collectionSet = useMemo(() => new Set(profile.collection), [profile.collection])

  function goBack() {
    setIndex(Math.max(0, currentIndex - 1))
  }

  function goNext() {
    setIndex(Math.min(total - 1, currentIndex + 1))
  }

  return (
    <section className="page-section" aria-labelledby="for-you-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Personalized selection</p>
          <h1 className="page-title" id="for-you-title">
            For You
          </h1>
        </div>
        {hasTaste(profile) ? (
          <span className="taste-pill">{profile.genres.length > 0 ? profile.genres.slice(0, 2).join(' / ') : 'Your taste'}</span>
        ) : (
          <span className="taste-pill taste-pill-muted">Curated</span>
        )}
      </div>

      {hero ? (
        <>
          <article className="hero-card">
            <button
              className="hero-main"
              type="button"
              onClick={() => onOpenAlbum(hero.album)}
              aria-label={`View details for ${hero.album.title} by ${hero.album.artist}`}
            >
              <CoverArt
                coverUrl={hero.album.coverUrl}
                title={hero.album.title}
                className="hero-cover"
                width={96}
                height={96}
                iconSize={26}
                eager
              />
              <span className="hero-body">
                {hero.album.bestRank ? <span className="rank-pill">#{hero.album.bestRank} Best Albums</span> : null}
                <span className="hero-title">{hero.album.title}</span>
                <span className="hero-artist">{hero.album.artist}</span>
                <span className="hero-meta">{albumMeta(hero.album)}</span>
              </span>
            </button>

            <AlbumActionButtons
              liked={likedSet.has(hero.album.id)}
              queued={queueSet.has(hero.album.id)}
              collected={collectionSet.has(hero.album.id)}
              onAction={(action) => onAction(hero.album, action)}
            />

            <div className="pager-row">
              <button className="btn btn-secondary pager-btn" type="button" onClick={goBack} disabled={currentIndex === 0}>
                <IconArrowLeft size={14} />
                Back
              </button>
              <span className="pager-count" aria-live="polite">
                {currentIndex + 1} of {total}
              </span>
              <button className="btn btn-secondary pager-btn" type="button" onClick={goNext} disabled={currentIndex >= total - 1}>
                Next
                <IconArrowRight size={14} />
              </button>
            </div>
          </article>

          {upNext.length > 0 && (
            <div className="h-section">
              <div className="h-head">
                <h2 className="section-title">Up Next</h2>
                <span className="muted small">Tap an album to open it</span>
              </div>
              <ul className="h-scroll">
                {upNext.map((item, tileIndex) => (
                  <li key={item.album.id} style={{ animationDelay: `${Math.min(tileIndex, 7) * 30}ms` }} className="h-item">
                    <button
                      className="tile"
                      type="button"
                      onClick={() => onOpenAlbum(item.album)}
                      aria-label={`View details for ${item.album.title} by ${item.album.artist}`}
                    >
                      <span className="tile-cover-wrap">
                        <CoverArt
                          coverUrl={item.album.coverUrl}
                          title={item.album.title}
                          className="tile-cover"
                          width={88}
                          height={88}
                        />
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
          <p className="empty-text">
            You have already sorted all current candidates. Reset your taste in You or explore the Best Albums list.
          </p>
        </div>
      )}
    </section>
  )
}