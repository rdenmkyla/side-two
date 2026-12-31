import { useMemo, useState } from 'react'
import { CoverArt } from '../components/CoverArt'
import { IconClose, IconFilter } from '../components/Icons'
import {
  bestMatches,
  hasTaste,
  type LibraryAlbum,
  type LibraryData,
  type Profile,
} from '../lib/recommend'
import { haptic } from '../lib/toast'
import { useOverlayBack } from '../lib/useBack'

type Props = {
  library: LibraryData
  profile: Profile
  date: Date
  onOpenAlbum: (album: LibraryAlbum) => void
}

const PAGE_SIZE = 30

export function BestPage({ library, profile, date, onOpenAlbum }: Props) {
  const [appliedGenre, setAppliedGenre] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [draftGenre, setDraftGenre] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)

  const list = useMemo(
    () => bestMatches(library, profile, date, appliedGenre),
    [library, profile, date, appliedGenre],
  )
  const closeFilter = () => setFilterOpen(false)
  const requestFilterBack = useOverlayBack(filterOpen, closeFilter)

  function openFilter() {
    haptic(6)
    setDraftGenre(appliedGenre)
    setFilterOpen(true)
  }

  function confirmFilter() {
    haptic(6)
    setAppliedGenre(draftGenre)
    setVisible(PAGE_SIZE)
    setFilterOpen(false)
  }

  function clearFilter() {
    haptic(6)
    setAppliedGenre(null)
    setVisible(PAGE_SIZE)
  }

  const sortedLabel = hasTaste(profile) ? 'Sorted for your taste' : 'Sorted by our ranking'

  return (
    <section className="page-section" key="best" aria-labelledby="best-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Rolling Stone 500</p>
          <h1 className="page-title" id="best-title">
            Best Albums Ever
          </h1>
        </div>
      </div>
      <p className="muted source-line">{library.bestSource}</p>

      <div className="toolbar">
        <button className="filter-button" type="button" onClick={openFilter}>
          <IconFilter size={16} />
          <span>Genre: {appliedGenre ?? 'All Genres'}</span>
        </button>
        <span className="sort-label">{sortedLabel}</span>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">No albums found</h2>
          <p className="empty-text">No album in the 500 list matches the selected genre.</p>
          <button className="btn btn-primary" type="button" onClick={clearFilter}>
            Show All Genres
          </button>
        </div>
      ) : (
        <>
          <ul className="album-grid">
            {list.slice(0, visible).map((item, index) => (
              <li key={item.album.id} className="grid-item" style={{ animationDelay: `${Math.min(index, 9) * 25}ms` }}>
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
                      width={160}
                      height={160}
                    />
                    {item.album.bestRank ? <span className="tile-rank">#{item.album.bestRank}</span> : null}
                  </span>
                  <span className="tile-title">{item.album.title}</span>
                  <span className="tile-artist">{item.album.artist}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.length > visible && (
            <button className="btn btn-secondary btn-block" type="button" onClick={() => setVisible((value) => value + PAGE_SIZE)}>
              Show {PAGE_SIZE} More
            </button>
          )}
        </>
      )}

      {filterOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={requestFilterBack}>
          <section
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="genre-filter-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-top">
              <h2 className="section-title" id="genre-filter-title">
                Filter by Genre
              </h2>
              <button className="icon-btn" type="button" onClick={requestFilterBack} aria-label="Close filter">
                <IconClose size={18} />
              </button>
            </div>
            <div className="chip-wrap genre-filter-list">
              <button
                className={`chip${draftGenre === null ? ' chip-active' : ''}`}
                type="button"
                aria-pressed={draftGenre === null}
                onClick={() => setDraftGenre(null)}
              >
                All Genres
              </button>
              {library.genres.map((genre) => (
                <button
                  key={genre}
                  className={`chip${draftGenre === genre ? ' chip-active' : ''}`}
                  type="button"
                  aria-pressed={draftGenre === genre}
                  onClick={() => setDraftGenre(genre)}
                >
                  {genre}
                </button>
              ))}
            </div>
            <div className="sheet-confirm-row">
              <button className="btn btn-secondary" type="button" onClick={requestFilterBack}>
                Cancel
              </button>
              <button className="btn btn-primary" type="button" onClick={confirmFilter}>
                Confirm
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}