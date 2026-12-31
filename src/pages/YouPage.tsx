import { useState } from 'react'
import type { AlbumAction } from '../components/AlbumActions'
import { CoverArt } from '../components/CoverArt'
import { IconClose, IconFilter } from '../components/Icons'
import type { LibraryAlbum, LibraryData } from '../lib/library'
import type { Profile } from '../lib/recommend'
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

const TABS: { id: CollectionTab; label: string; action: AlbumAction }[] = [
  { id: 'queue', label: 'Queue', action: 'queue' },
  { id: 'collection', label: 'Collection', action: 'collection' },
  { id: 'liked', label: 'Liked', action: 'like' },
]

const EMPTY: Record<CollectionTab, { title: string; text: string }> = {
  queue: { title: 'Your queue is empty', text: 'Add albums you want to listen to from For You or Best Albums.' },
  collection: { title: 'Your collection is empty', text: 'Mark albums you have listened to with Add to Collection.' },
  liked: { title: 'No liked albums yet', text: 'Like albums you enjoy to refine your recommendations.' },
}

export function YouPage({ library, profile, onUpdateGenres, onAction, onRequestReset, onOpenAlbum }: Props) {
  const [tab, setTab] = useState<CollectionTab>('queue')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [draft, setDraft] = useState<string[]>([])
  const closeSheet = () => setSheetOpen(false)
  const requestSheetBack = useOverlayBack(sheetOpen, closeSheet)

  const ids: Record<CollectionTab, string[]> = {
    queue: profile.queue,
    collection: profile.collection,
    liked: profile.liked,
  }
  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0]
  const items = ids[tab]
    .map((id) => library.byId.get(id))
    .filter((album): album is LibraryAlbum => Boolean(album))

  function openSheet() {
    haptic(6)
    setDraft(profile.genres)
    setSheetOpen(true)
  }

  function toggleDraft(genre: string) {
    haptic(4)
    setDraft((current) => (current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre]))
  }

  function confirmGenres() {
    haptic(6)
    onUpdateGenres(draft)
    setSheetOpen(false)
  }

  return (
    <section className="page-section" aria-labelledby="you-title">
      <div className="page-head">
        <div>
          <p className="eyebrow">Your profile</p>
          <h1 className="page-title" id="you-title">
            You
          </h1>
        </div>
      </div>

      <div className="card taste-card">
        <div className="section-row">
          <h2 className="section-title">Genres You Listen To</h2>
          <button className="link-button" type="button" onClick={openSheet}>
            <IconFilter size={14} />
            Edit Genres
          </button>
        </div>
        {profile.genres.length > 0 ? (
          <div className="chip-wrap">
            {profile.genres.map((genre) => (
              <span className="chip chip-selected" key={genre}>
                {genre}
              </span>
            ))}
          </div>
        ) : (
          <p className="muted">No genres selected yet. Choose genres to personalize your picks.</p>
        )}
      </div>

      <div className="card collection-card">
        <div className="tabs" role="tablist" aria-label="Your albums">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={`tab${tab === item.id ? ' tab-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                haptic(4)
                setTab(item.id)
              }}
            >
              {item.label}
              <span className="tab-count">{ids[item.id].length}</span>
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="collection-empty">
            <h3 className="empty-title">{EMPTY[tab].title}</h3>
            <p className="empty-text">{EMPTY[tab].text}</p>
          </div>
        ) : (
          <ul className="collection-list" role="tabpanel">
            {items.map((album, index) => (
              <li className="collection-row" key={album.id} style={{ animationDelay: `${Math.min(index, 7) * 26}ms` }}>
                <button
                  className="collection-main"
                  type="button"
                  onClick={() => onOpenAlbum(album)}
                  aria-label={`Open ${album.title} by ${album.artist}`}
                >
                  <CoverArt src={album.coverUrl} title={album.title} className="collection-cover" iconSize={18} />
                  <span className="collection-body">
                    <span className="collection-title">{album.title}</span>
                    <span className="collection-artist">{album.artist}</span>
                  </span>
                </button>
                <button
                  className="collection-remove"
                  type="button"
                  onClick={() => onAction(album, activeTab.action)}
                  aria-label={`Remove ${album.title} from ${activeTab.label}`}
                >
                  <IconClose size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button className="btn btn-ghost btn-block" type="button" onClick={onRequestReset}>
        Reset Taste and History
      </button>

      {sheetOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={requestSheetBack}>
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
              <button className="icon-btn" type="button" onClick={requestSheetBack} aria-label="Close genre picker">
                <IconClose size={17} />
              </button>
            </div>
            <div className="sheet-scroll-box">
              <div className="chip-wrap">
                {library.genres.map((genre) => {
                  const active = draft.includes(genre)
                  return (
                    <button
                      key={genre}
                      className={`chip${active ? ' chip-active' : ''}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDraft(genre)}
                    >
                      {genre}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="sheet-actions">
              <button className="btn btn-secondary" type="button" onClick={requestSheetBack}>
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