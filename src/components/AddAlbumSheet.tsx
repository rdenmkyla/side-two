import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CoverArt } from './CoverArt'
import { IconPlus, IconSearch } from './Icons'
import { Sheet } from './Sheet'
import { displayYear, kindLabel, metaLine, type Album } from '../lib/albums'
import { collectionStatus, type CollectionState, type CollectionTarget } from '../lib/collection'
import { searchAlbums } from '../lib/deezer'

type Props = {
  collection: CollectionState
  onAdd: (album: Album, target: CollectionTarget) => 'added' | 'exists'
  onClose: () => void
}

export function AddAlbumSheet({ collection, onAdd, onClose }: Props) {
  const [target, setTarget] = useState<CollectionTarget>('want')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Album[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)
  const requestRef = useRef(0)

  useEffect(() => {
    return () => {
      requestRef.current += 1
    }
  }, [])

  async function handleSearch(event: FormEvent) {
    event.preventDefault()
    const clean = query.trim()
    if (!clean || loading) return
    const requestId = ++requestRef.current
    setLoading(true)
    setError(null)
    try {
      const albums = await searchAlbums(clean)
      if (requestRef.current !== requestId) return
      setResults(albums)
      setSearched(true)
    } catch (err) {
      if (requestRef.current !== requestId) return
      setError(err instanceof Error ? err.message : 'Could not search Deezer. Please try again.')
      setResults([])
      setSearched(true)
    } finally {
      if (requestRef.current === requestId) setLoading(false)
    }
  }

  return (
    <Sheet title="Add album" onClose={onClose}>
      <div className="target-row">
        <span className="target-label">Add to</span>
        <div className="segmented" role="group" aria-label="Add to">
          <button
            className={`seg-btn${target === 'want' ? ' seg-btn-active' : ''}`}
            type="button"
            aria-pressed={target === 'want'}
            onClick={() => setTarget('want')}
          >
            Want to listen
          </button>
          <button
            className={`seg-btn${target === 'listened' ? ' seg-btn-active' : ''}`}
            type="button"
            aria-pressed={target === 'listened'}
            onClick={() => setTarget('listened')}
          >
            Listened
          </button>
        </div>
      </div>

      <form className="search-form" onSubmit={(event) => void handleSearch(event)}>
        <div className="search-box">
          <IconSearch size={17} />
          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Deezer by title or artist"
            aria-label="Search Deezer by title or artist"
            autoComplete="off"
          />
        </div>
        <button className="btn btn-primary search-submit" type="submit" disabled={loading || !query.trim()}>
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {error ? (
        <div className="inline-message error" role="alert">
          {error}
        </div>
      ) : null}

      {loading ? (
        <ul className="sheet-list" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <li className="skeleton sheet-skeleton" key={item} />
          ))}
        </ul>
      ) : results.length > 0 ? (
        <ul className="sheet-list">
          {results.map((album, index) => {
            const status = collectionStatus(collection, album)
            const year = displayYear(album)
            const meta = [year, kindLabel(album)].filter(Boolean).join(' \u00b7 ')
            return (
              <li
                className="sheet-row"
                key={album.id}
                style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
              >
                <CoverArt src={album.coverUrl} title={album.title} className="sheet-row-cover" iconSize={20} />
                <div className="sheet-row-info">
                  <span className="sheet-row-title">{album.title}</span>
                  <span className="sheet-row-artist">{album.artist}</span>
                  <span className="sheet-row-meta">{meta || metaLine(album)}</span>
                </div>
                {status ? (
                  <span className="status-badge">{status === 'want' ? 'Saved' : 'Listened'}</span>
                ) : (
                  <button className="mini-btn add-mini" type="button" onClick={() => onAdd(album, target)}>
                    <IconPlus size={14} />
                    Add
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : searched && !error ? (
        <div className="sheet-state">
          <h3>No albums found</h3>
          <p>Try another title or artist name.</p>
        </div>
      ) : !error ? (
        <div className="sheet-state">
          <h3>Find an album or EP</h3>
          <p>Search Deezer by title or artist, then add it to Want to listen or Listened.</p>
        </div>
      ) : null}
    </Sheet>
  )
}