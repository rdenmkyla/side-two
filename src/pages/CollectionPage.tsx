import { useMemo, useRef, useState } from 'react'
import { AddAlbumSheet } from '../components/AddAlbumSheet'
import { CoverArt } from '../components/CoverArt'
import { GenreSheet } from '../components/GenreSheet'
import { IconArrowUpRight, IconClose, IconFilter, IconMore, IconPlus, IconSearch } from '../components/Icons'
import { Sheet } from '../components/Sheet'
import { displayYear, normalizeText, spotifyUrlFor, type Album } from '../lib/albums'
import type { CollectionState, CollectionTarget } from '../lib/collection'

type Props = {
  collection: CollectionState
  allGenres: string[]
  onAddAlbum: (album: Album, target: CollectionTarget) => 'added' | 'exists'
  onMoveAlbum: (album: Album, from: CollectionTarget) => void
  onRemoveAlbum: (album: Album, from: CollectionTarget) => void
  onExport: () => void
  onImportFile: (file: File) => void
  onSpotifyOpen?: (album: Album) => void
}

export function CollectionPage({ collection, allGenres, onAddAlbum, onMoveAlbum, onRemoveAlbum, onExport, onImportFile, onSpotifyOpen }: Props) {
  const [tab, setTab] = useState<CollectionTarget>('want')
  const [query, setQuery] = useState('')
  const [genreFilter, setGenreFilter] = useState<string[]>([])
  const [genreSheetOpen, setGenreSheetOpen] = useState(false)
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [albumMenu, setAlbumMenu] = useState<Album | null>(null)
  const [confirmAction, setConfirmAction] = useState<'move' | 'remove' | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const collectionGenres = useMemo(() => {
    const set = new Set<string>()
    for (const album of [...collection.want, ...collection.listened]) {
      for (const genre of album.genres) set.add(genre)
    }
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [collection])

  const genreOptions = useMemo(() => {
    const set = new Set<string>([...allGenres, ...collectionGenres, ...genreFilter])
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [allGenres, collectionGenres, genreFilter])

  const items = collection[tab]
  const filtered = useMemo(() => {
    const q = normalizeText(query)
    return items.filter((album) => {
      if (q) {
        const haystack = normalizeText(`${album.title} ${album.artist}`)
        if (!haystack.includes(q)) return false
      }
      if (genreFilter.length > 0 && !album.genres.some((genre) => genreFilter.includes(genre))) return false
      return true
    })
  }, [items, query, genreFilter])

  const otherLabel: Record<CollectionTarget, string> = { want: 'Listened', listened: 'Want to listen' }

  function clearFilters() {
    setQuery('')
    setGenreFilter([])
  }

  function handleFileChange(file: File | undefined) {
    if (!file) return
    onImportFile(file)
  }

  return (
    <section className="collection-page" aria-label="Collection">
      <div className="collection-head">
        <h1 className="page-title">Collection</h1>
        <div className="head-actions">
          <button
            className="icon-btn"
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="More options"
            title="More options"
          >
            <IconMore size={18} />
          </button>
          <button
            className="icon-btn add-album-btn"
            type="button"
            onClick={() => setAddSheetOpen(true)}
            aria-label="Add album"
            title="Add album"
          >
            <IconPlus size={18} />
          </button>
        </div>
      </div>

      <div className="collection-search-row">
        <div className="search-box">
          <IconSearch size={17} />
          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title or artist"
            aria-label="Search by title or artist"
            autoComplete="off"
          />
          {query ? (
            <button className="clear-btn" type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <IconClose size={15} />
            </button>
          ) : null}
        </div>
        <button className="tool-btn genre-tool" type="button" onClick={() => setGenreSheetOpen(true)}>
          <IconFilter size={16} />
          <span>Genre</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept="application/json,.json"
        aria-label="Import collection file"
        onChange={(event) => {
          handleFileChange(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      <div className="tabs" role="tablist" aria-label="Collection tabs">
        {(['want', 'listened'] as CollectionTarget[]).map((id) => (
          <button
            key={id}
            className={`tab${tab === id ? ' tab-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {id === 'want' ? 'Want to listen' : 'Listened'}
            <span className="tab-count">{collection[id].length}</span>
          </button>
        ))}
      </div>

      <div className="collection-content" key={tab}>
        {items.length === 0 ? (
          <div className="empty-card">
            <h2>{tab === 'want' ? 'Nothing in Want to listen yet' : 'Nothing in Listened yet'}</h2>
            <p>
              {tab === 'want'
                ? 'Save an album from For You or add one from Deezer to listen later.'
                : 'Mark an album as Listened from For You or move one here when you have heard it.'}
            </p>
          </div>
        ) : filtered.length === 0 ? (
        <div className="empty-card">
          <h2>No albums match your search</h2>
          <p>Try a different title, artist, or genre filter.</p>
          <button className="btn btn-secondary" type="button" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="collection-list">
          {filtered.map((album, index) => {
            const year = displayYear(album)
            return (
              <li
                className="collection-card"
                key={album.id}
                style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
              >
                <CoverArt src={album.coverUrl} title={album.title} className="collection-cover" iconSize={22} />
                <div className="collection-info">
                  <h2 className="collection-title">{album.title}</h2>
                  <p className="collection-meta-line">
                    <span className="collection-artist">{album.artist}</span>
                    {year ? <span className="collection-meta"> · {year}</span> : null}
                  </p>
                </div>
                <a
                  className="icon-btn spotify-link"
                  href={spotifyUrlFor(album)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onSpotifyOpen?.(album)}
                  aria-label={`Open ${album.title} in Spotify`}
                  title="Spotify"
                >
                  <IconArrowUpRight size={17} />
                </a>
                <button
                  className="icon-btn card-menu-btn"
                  type="button"
                  onClick={() => {
                    setConfirmAction(null)
                    setAlbumMenu(album)
                  }}
                  aria-label={`Options for ${album.title}`}
                  title="Options"
                >
                  <IconMore size={18} />
                </button>
              </li>
            )
            })}
          </ul>
        )}
      </div>

      {genreSheetOpen && (
        <GenreSheet
          genres={genreOptions}
          selected={genreFilter}
          onClose={() => setGenreSheetOpen(false)}
          onApply={(genres) => {
            setGenreFilter(genres)
            setGenreSheetOpen(false)
          }}
        />
      )}

      {addSheetOpen && (
        <AddAlbumSheet collection={collection} onAdd={onAddAlbum} onClose={() => setAddSheetOpen(false)} />
      )}

      {menuOpen && (
        <Sheet title="Options" onClose={() => setMenuOpen(false)}>
          <div className="menu-list">
            <button
              className="btn btn-secondary menu-btn"
              type="button"
              onClick={() => {
                setMenuOpen(false)
                onExport()
              }}
            >
              Export
            </button>
            <button
              className="btn btn-secondary menu-btn"
              type="button"
              onClick={() => {
                setMenuOpen(false)
                fileInputRef.current?.click()
              }}
            >
              Import
            </button>
          </div>
        </Sheet>
      )}

      {albumMenu && (
        <Sheet
          panelClassName="sheet-album-menu"
          title={
            confirmAction === 'move'
              ? 'Move album?'
              : confirmAction === 'remove'
                ? 'Remove album?'
                : 'Options'
          }
          onClose={() => {
            setAlbumMenu(null)
            setConfirmAction(null)
          }}
          footer={
            confirmAction ? (
              <>
                <button className="btn btn-secondary" type="button" onClick={() => setConfirmAction(null)}>
                  Cancel
                </button>
                <button
                  className={`btn ${confirmAction === 'remove' ? 'btn-danger' : 'btn-primary'}`}
                  type="button"
                  onClick={() => {
                    const album = albumMenu
                    const action = confirmAction
                    setAlbumMenu(null)
                    setConfirmAction(null)
                    if (action === 'move') onMoveAlbum(album, tab)
                    else onRemoveAlbum(album, tab)
                  }}
                >
                  {confirmAction === 'remove' ? 'Remove' : 'Move'}
                </button>
              </>
            ) : undefined
          }
        >
          <div className="menu-album">
            <CoverArt
              src={albumMenu.coverUrl}
              title={albumMenu.title}
              className="collection-cover menu-cover"
              iconSize={20}
            />
            <div className="menu-album-info">
              <span className="sheet-row-title">{albumMenu.title}</span>
              <span className="sheet-row-artist">{albumMenu.artist}</span>
            </div>
          </div>
          <div className="menu-swap" key={confirmAction ?? 'options'}>
            {confirmAction ? (
              <p className="confirm-message">
                {confirmAction === 'move'
                  ? `Move "${albumMenu.title}" to ${otherLabel[tab]}?`
                  : `Remove "${albumMenu.title}" from ${tab === 'want' ? 'Want to listen' : 'Listened'}?`}
              </p>
            ) : (
              <div className="menu-list">
                <button
                  className="btn btn-secondary menu-btn"
                  type="button"
                  onClick={() => setConfirmAction('move')}
                >
                  Move to {otherLabel[tab]}
                </button>
                <button
                  className="btn btn-secondary menu-btn menu-btn-danger"
                  type="button"
                  onClick={() => setConfirmAction('remove')}
                >
                  <IconClose size={15} />
                  Remove
                </button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </section>
  )
}