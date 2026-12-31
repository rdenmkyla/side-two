import { useState } from 'react'
import { CoverArt } from '../components/CoverArt'
import { IconClose, IconFilter } from '../components/Icons'
import { albumMeta } from '../lib/format'
import type { LibraryAlbum, LibraryData } from '../lib/library'
import { hasTaste, rankBestAlbums, type Profile } from '../lib/recommend'
import { haptic } from '../lib/toast'
import { useOverlayBack } from '../lib/useBack'

type Props = {
  library: LibraryData
  profile: Profile
  date: Date
  onOpenAlbum: (album: LibraryAlbum) => void
}

const PAGE_SIZE = 25

export function BestPage({ library, profile, date, onOpenAlbum }: Props) {
  const [genre, setGenre] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [draftGenre, setDraftGenre] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)

  const list = rankBestAlbums(library, profile, date, genre)
  const closeSheet = () => setSheetOpen(false)
  const requestSheetBack = useOverlayBack(sheetOpen, closeSheet)

  function openSheet() {
    haptic(6)
    setDraftGenre(genre)
    setSheetOpen(true)
  }

  function applyFilter() {
    haptic(6)
    setGenre(draftGenre)
    setVisible(PAGE_SIZE)
    setSheetOpen(false)
  }

  function resetFilter() {
    haptic(6)
    setGenre(null)
    setVisible(PAGE_SIZE)
  }

  return (
    <section className="page-section" aria-labelledby="best-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Rolling Stone 500</p>
          <h1 className="page-title" id="best-title">
            Best Albums Ever
          </h1>
        </div>
      </div>
      <p className="muted source-line">{library.bestSource}</p>

      <div className="best-toolbar">
        <button className="filter-button" type="button" onClick={openSheet}>
          <IconFilter size={15} />
          <span>Genre: {genre ?? 'All Genres'}</span>
        </button>
        <span className="sort-label">{hasTaste(profile) ? 'Sorted for you' : 'Sorted by our ranking'}</span>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <h2 className="empty-title">No albums found</h2>
          <p className="empty-text">No album in the 500 list matches this genre.</p>
          <button className="btn btn-primary" type="button" onClick={resetFilter}>
            Show All Genres
          </button>
        </div>
      ) : (
        <>
          <ul className="best-list">
            {list.slice(0, visible).map((item, index) => (
              <li key={item.album.id} className="best-row" style={{ animationDelay: `${Math.min(index, 9) * 24}ms` }}>
                <button
                  className="best-row-main"
                  type="button"
                  onClick={() => onOpenAlbum(item.album)}
                  aria-label={`Open ${item.album.title} by ${item.album.artist}`}
                >
                  <span className="best-rank">#{item.album.bestRank}</span>
                  <CoverArt src={item.album.coverUrl} title={item.album.title} className="best-cover" iconSize={20} />
                  <span className="best-body">
                    <span className="best-title">{item.album.title}</span>
                    <span className="best-artist">{item.album.artist}</span>
                    <span className="best-meta">{albumMeta(item.album)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {list.length > visible && (
            <button className="btn btn-secondary btn-block" type="button" onClick={() => setVisible((value) => value + PAGE_SIZE)}>
              Show More
            </button>
          )}
        </>
      )}

      {sheetOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={requestSheetBack}>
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
              <button className="icon-btn" type="button" onClick={requestSheetBack} aria-label="Close filter">
                <IconClose size={17} />
              </button>
            </div>
            <div className="sheet-scroll-box">
              <div className="chip-wrap">
                <button
                  className={`chip${draftGenre === null ? ' chip-active' : ''}`}
                  type="button"
                  aria-pressed={draftGenre === null}
                  onClick={() => setDraftGenre(null)}
                >
                  All Genres
                </button>
                {library.genres.map((item) => (
                  <button
                    key={item}
                    className={`chip${draftGenre === item ? ' chip-active' : ''}`}
                    type="button"
                    aria-pressed={draftGenre === item}
                    onClick={() => setDraftGenre(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="sheet-actions">
              <button className="btn btn-secondary" type="button" onClick={requestSheetBack}>
                Cancel
              </button>
              <button className="btn btn-primary" type="button" onClick={applyFilter}>
                Confirm
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}