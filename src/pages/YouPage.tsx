import { useState } from 'react'
import type { AlbumAction } from '../components/AlbumActionButtons'
import { CoverArt } from '../components/CoverArt'
import { IconClose, IconFilter } from '../components/Icons'
import { type LibraryAlbum, type LibraryData, type Profile } from '../lib/recommend'
import { haptic } from '../lib/toast'
import { useOverlayBack } from '../lib/useBack'

type Props = {
  library: LibraryData
  profile: Profile
  onUpdateGenres: (genres: string[]) => void
  onAction: (album: LibraryAlbum, action: AlbumAction) => void
  onRequestReset: () => void
  onOpenAlbum: (album: LibraryAlbum) => void
}

type CollectionTab = 'queue' | 'collection' | 'liked'

const TABS: { id: CollectionTab; label: string }[] = [
  { id: 'queue', label: 'Queue' },
  { id: 'collection', label: 'Collection' },
  { id: 'liked', label: 'Liked' },
]

const EMPTY_COPY: Record<CollectionTab, { title: string; text: string }> = {
  queue: { title: 'Your queue is empty', text: 'Add albums you want to listen to from For You, Best Albums, or an album page.' },
  collection: { title: 'Your collection is empty', text: 'Mark albums you have listened to with Add to Collection.' },
  liked: { title: 'No liked albums yet', text: 'Like albums you enjoy to refine your recommendations.' },
}

export function YouPage({ library, profile, onUpdateGenres, onAction, onRequestReset, onOpenAlbum }: Props) {
  const [genreSheetOpen, setGenreSheetOpen] = useState(false)
  const [draftGenres, setDraftGenres] = useState<string[]>([])
  const [tab, setTab] = useState<CollectionTab>('queue')

  const closeGenreSheet = () => setGenreSheetOpen(false)
  const requestGenreBack = useOverlayBack(genreSheetOpen, closeGenreSheet)

  function openGenreSheet() {
    haptic(6)
    setDraftGenres(profile.genres)
    setGenreSheetOpen(true)
  }

  function toggleDraftGenre(genre: string) {
    haptic(4)
    setDraftGenres((current) => (current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre]))
  }

  function confirmGenres() {
    haptic(6)
    onUpdateGenres(draftGenres)
    setGenreSheetOpen(false)
  }

  const tabIds: Record<CollectionTab, string[]> = {
    queue: profile.queue,
    collection: profile.collection,
    liked: profile.liked,
  }
  const actionForTab: Record<CollectionTab, AlbumAction> = {
    queue: 'queue',
    collection: 'collection',
    liked: 'like',
  }
  const items = tabIds[tab]
    .map((id) => library.byId.get(id))
    .filter((album): album is LibraryAlbum => Boolean(album))

  return (
    <section className="page-section" key="you" aria-labelledby="you-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Your profile</p>
          <h1 className="page-title" id="you-title">
            You
          </h1>
        </div>
      </div>

      <div className="you-section">
        <div className="section-row">
          <h2 className="section-title">Genres You Listen To</h2>
          <button className="link-button" type="button" onClick={openGenreSheet}>
            <IconFilter size={15} />
            Edit Genres
          </button>
        </div>
        {profile.genres.length > 0 ? (
          <div className="chip-wrap selected-chips">
            {profile.genres.map((genre) => (
              <span className="chip chip-selected" key={genre}>
                {genre}
              </span>
            ))}
          </div>
        ) : (
          <p className="muted">No genres selected yet. Choose genres to personalize your recommendations.</p>
        )}
      </div>

      <div className="you-section">
        <div className="collection-tabs" role="tablist" aria-label="Your albums">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={`collection-tab${tab === item.id ? ' collection-tab-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                haptic(4)
                setTab(item.id)
              }}
            >
              {item.label}
              <span className="tab-count">{tabIds[item.id].length}</span>
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="empty compact-empty">
            <h3 className="empty-title">{EMPTY_COPY[tab].title}</h3>
            <p className="empty-text">{EMPTY_COPY[tab].text}</p>
          </div>
        ) : (
          <ul className="collection-list" role="tabpanel">
            {items.map((album, index) => (
              <li
                className="collection-row"
                key={album.id}
                style={{ animationDelay: `${Math.min(index, 7) * 30}ms` }}
              >
                <button
                  className="collection-main"
                  type="button"
                  onClick={() => onOpenAlbum(album)}
                  aria-label={`View details for ${album.title} by ${album.artist}`}
                >
                  <CoverArt coverUrl={album.coverUrl} title={album.title} className="collection-cover" width={48} height={48} />
                  <span className="collection-body">
                    <span className="collection-title">{album.title}</span>
                    <span className="collection-artist">{album.artist}</span>
                  </span>
                </button>
                <button
                  className="collection-remove"
                  type="button"
                  onClick={() => onAction(album, actionForTab[tab])}
                  aria-label={`Remove ${album.title} from ${TABS.find((item) => item.id === tab)?.label ?? tab}`}
                >
                  <IconClose size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button className="btn btn-secondary btn-block" type="button" onClick={onRequestReset}>
        Reset Taste and History
      </button>

      {genreSheetOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={requestGenreBack}>
          <section
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="genre-picker-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-top">
              <h2 className="section-title" id="genre-picker-title">
                Choose Genres
              </h2>
              <button className="icon-btn" type="button" onClick={requestGenreBack} aria-label="Close genre picker">
                <IconClose size={18} />
              </button>
            </div>
            <p className="muted">Select the genres you listen to most. Your recommendations will adapt automatically.</p>
            <div className="chip-wrap genre-filter-list">
              {library.genres.map((genre) => {
                const active = draftGenres.includes(genre)
                return (
                  <button
                    key={genre}
                    className={`chip${active ? ' chip-active' : ''}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDraftGenre(genre)}
                  >
                    {genre}
                  </button>
                )
              })}
            </div>
            <div className="sheet-confirm-row">
              <button className="btn btn-secondary" type="button" onClick={requestGenreBack}>
                Cancel
              </button>
              <button className="btn btn-primary" type="button" onClick={confirmGenres}>
                Confirm
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}