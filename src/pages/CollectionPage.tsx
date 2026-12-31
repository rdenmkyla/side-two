import { useMemo, useRef, useState } from 'react'
import { AddAlbumSheet } from '../components/AddAlbumSheet'
import { CoverArt } from '../components/CoverArt'
import { GenreSheet } from '../components/GenreSheet'
import { IconArrowUpRight, IconClose, IconFilter, IconPlus, IconSearch, IconSparkle } from '../components/Icons'
import { SimilarSheet } from '../components/SimilarSheet'
import { displayYear, normalizeText, spotifyUrlFor, type Album } from '../lib/albums'
import type { CollectionState, CollectionTarget } from '../lib/collection'

type Props = {
  collection: CollectionState
  onAddAlbum: (album: Album, target: CollectionTarget) => 'added' | 'exists'
  onMoveAlbum: (album: Album, from: CollectionTarget) => void
  onRemoveAlbum: (album: Album, from: CollectionTarget) => void
  onExport: () => void
  onImportFile: (file: File) => void
}

export function CollectionPage({ collection, onAddAlbum, onMoveAlbum, onRemoveAlbum, onExport, onImportFile }: Props) {
  const [tab, setTab] = useState<CollectionTarget>('want')
  const [query, setQuery] = useState('')
  const [genreFilter, setGenreFilter] = useState<string[]>([])
  const [genreSheetOpen, setGenreSheetOpen] = useState(false)
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  const [similarSource, setSimilarSource] = useState<Album | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const collectionGenres = useMemo(() => {
    const set = new Set<string>()
    for (const album of [...collection.want, ...collection.listened]) {
      for (const genre of album.genres) set.add(genre)
    }
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [collection])

  const genreOptions = useMemo(() => {
    const set = new Set<string>([...collectionGenres, ...genreFilter])
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [collectionGenres, genreFilter])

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
  const currentLabel: Record<CollectionTarget, string> = { want: 'Want to listen', listened: 'Listened' }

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
        <div>
          <p className="eyebrow">Your library</p>
          <h1 className="page-title">Collection</h1>
        </div>
        <button className="btn btn-accent add-album-btn" type="button" onClick={() => setAddSheetOpen(true)}>
          <IconPlus size={17} />
          Add album
        </button>
      </div>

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

      <div className="collection-toolbar">
        <button className="tool-btn genre-tool" type="button" onClick={() => setGenreSheetOpen(true)}>
          <IconFilter size={16} />
          <span>Genre</span>
          {genreFilter.length > 0 ? <span className="tool-count">{genreFilter.length}</span> : null}
        </button>
        <div className="toolbar-right">
          <button className="tool-btn" type="button" onClick={onExport}>
            Export
          </button>
          <button className="tool-btn" type="button" onClick={() => fileInputRef.current?.click()}>
            Import
          </button>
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
        </div>
      </div>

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

      {items.length === 0 ? (
        <div className="empty-card">
          <h2>{tab === 'want' ? 'Nothing in Want to listen yet' : 'Nothing in Listened yet'}</h2>
          <p>
            {tab === 'want'
              ? 'Save an album from Today or add one from Deezer to listen later.'
              : 'Mark an album as Listened from Today or move one here when you have heard it.'}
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
          {filtered.map((album) => {
            const year = displayYear(album)
            return (
              <li className="collection-card" key={album.id}>
                <div className="collection-top">
                  <CoverArt src={album.coverUrl} title={album.title} className="collection-cover" iconSize={22} />
                  <div className="collection-info">
                    <h2 className="collection-title">{album.title}</h2>
                    <p className="collection-artist">{album.artist}</p>
                    {year ? <p className="collection-meta">{year}</p> : null}
                  </div>
                  <a
                    className="icon-btn spotify-link"
                    href={spotifyUrlFor(album)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${album.title} in Spotify`}
                    title="Spotify"
                  >
                    <IconArrowUpRight size={17} />
                  </a>
                </div>
                <div className="collection-actions">
                  <button className="mini-btn find-btn" type="button" onClick={() => setSimilarSource(album)}>
                    <IconSparkle size={14} />
                    Find similar
                  </button>
                  <button
                    className="mini-btn"
                    type="button"
                    onClick={() => onMoveAlbum(album, tab)}
                    aria-label={`Move ${album.title} to ${otherLabel[tab]}`}
                  >
                    Move
                  </button>
                  <button
                    className="mini-btn danger"
                    type="button"
                    onClick={() => onRemoveAlbum(album, tab)}
                    aria-label={`Remove ${album.title} from ${currentLabel[tab]}`}
                  >
                    <IconClose size={13} />
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {genreSheetOpen && (
        <GenreSheet
          genres={genreOptions}
          selected={genreFilter}
          title="Filter Collection by Genre"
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

      {similarSource && (
        <SimilarSheet
          source={similarSource}
          collection={collection}
          onAdd={onAddAlbum}
          onClose={() => setSimilarSource(null)}
        />
      )}
    </section>
  )
}