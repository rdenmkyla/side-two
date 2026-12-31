import { CoverArt } from '../components/CoverArt'
import { IconArrowLeft, IconArrowUpRight, IconBookmark, IconCheck, IconFilter, IconShuffle } from '../components/Icons'
import { displayYear, genreLabel, kindLabel, spotifyUrlFor, type Album } from '../lib/albums'

type Props = {
  album: Album | null
  emptyReason: 'no-match' | 'all-listened' | null
  filterActive: boolean
  genreCount: number
  canPrevious: boolean
  canShuffle: boolean
  saved: boolean
  listened: boolean
  onOpenGenre: () => void
  onPrevious: () => void
  onShuffle: () => void
  onSave: () => void
  onListened: () => void
  onAllGenres: () => void
  onGoCollection: () => void
}

export function TodayPage({
  album,
  emptyReason,
  filterActive,
  genreCount,
  canPrevious,
  canShuffle,
  saved,
  listened,
  onOpenGenre,
  onPrevious,
  onShuffle,
  onSave,
  onListened,
  onAllGenres,
  onGoCollection,
}: Props) {
  const year = album ? displayYear(album) : null
  const genre = album ? genreLabel(album) : ''
  const kind = album ? kindLabel(album) : ''
  const parts = [year, kind, genre].filter(Boolean)

  return (
    <section className="today" aria-label="Album of the day">
      <div className="today-toolbar">
        <button className="tool-btn genre-tool" type="button" onClick={onOpenGenre}>
          <IconFilter size={16} />
          <span>Genre</span>
          {genreCount > 0 ? <span className="tool-count">{genreCount}</span> : null}
        </button>
      </div>

      {album ? (
        <>
          <div className="cover-wrap" key={album.id}>
            <CoverArt src={album.coverUrl} title={album.title} className="cover" iconSize={44} eager />
          </div>

          <div className="album-info">
            <h1 className="album-title">{album.title}</h1>
            <p className="album-artist">{album.artist}</p>
            {parts.length > 0 ? <p className="album-meta">{parts.join(' \u00b7 ')}</p> : null}
          </div>

          <div className="actions">
            <a
              className="btn btn-primary"
              href={spotifyUrlFor(album)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in Spotify
              <IconArrowUpRight size={18} />
            </a>
            <div className="secondary-actions" role="group" aria-label="Album actions">
              <button
                className="btn btn-secondary sec-btn"
                type="button"
                onClick={onPrevious}
                disabled={!canPrevious}
              >
                <IconArrowLeft size={16} />
                <span>Previous</span>
              </button>
              <button className="btn btn-secondary sec-btn" type="button" onClick={onShuffle} disabled={!canShuffle}>
                <IconShuffle size={16} />
                <span>Shuffle</span>
              </button>
              <button
                className={`btn btn-secondary sec-btn${saved ? ' sec-btn-active' : ''}`}
                type="button"
                onClick={onSave}
                aria-pressed={saved}
              >
                <IconBookmark size={16} filled={saved} />
                <span>Save</span>
              </button>
              <button
                className={`btn btn-secondary sec-btn${listened ? ' sec-btn-listened' : ''}`}
                type="button"
                onClick={onListened}
                aria-pressed={listened}
              >
                <IconCheck size={16} />
                <span>Listened</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="state-card" role="status">
          <h1>{emptyReason === 'all-listened' ? 'All caught up' : 'No albums found'}</h1>
          <p>
            {emptyReason === 'all-listened'
              ? 'Every album for this selection has been marked as listened. Try all genres or check your collection.'
              : filterActive
                ? 'There are no albums for the selected genres. Try all genres instead.'
                : 'No albums are available right now.'}
          </p>
          <div className="state-actions">
            {filterActive ? (
              <button className="btn btn-primary" type="button" onClick={onAllGenres}>
                All genres
              </button>
            ) : null}
            {emptyReason === 'all-listened' ? (
              <button className="btn btn-secondary" type="button" onClick={onGoCollection}>
                Open Collection
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )
}