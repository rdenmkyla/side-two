import { useEffect, useRef, useState } from 'react'
import { CoverArt } from './CoverArt'
import { IconArrowUpRight, IconPlus } from './Icons'
import { Sheet } from './Sheet'
import { displayYear, kindLabel, spotifyUrlFor, type Album } from '../lib/albums'
import {
  collectionStatus,
  inListened,
  readSimilarCache,
  readStaleSimilarCache,
  writeSimilarCache,
  type CollectionState,
  type CollectionTarget,
} from '../lib/collection'
import { fetchSimilarAlbums } from '../lib/deezer'

type Props = {
  source: Album
  collection: CollectionState
  onAdd: (album: Album, target: CollectionTarget) => 'added' | 'exists'
  onClose: () => void
}

export function SimilarSheet({ source, collection, onAdd, onClose }: Props) {
  const [target, setTarget] = useState<CollectionTarget>('want')
  const [items, setItems] = useState<Album[]>(() => readSimilarCache(source.id) ?? [])
  const [loading, setLoading] = useState(() => readSimilarCache(source.id) === null)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const collectionRef = useRef(collection)

  useEffect(() => {
    collectionRef.current = collection
  }, [collection])

  useEffect(() => {
    let cancelled = false
    const cached = readSimilarCache(source.id)
    if (cached) return
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const albums = await fetchSimilarAlbums(source, (album) => inListened(collectionRef.current, album))
        if (cancelled) return
        setItems(albums)
        writeSimilarCache(source.id, albums)
      } catch (err) {
        if (cancelled) return
        const stale = readStaleSimilarCache(source.id)
        if (stale && stale.length > 0) {
          setItems(stale)
          setError('Showing cached results. Could not refresh from Deezer.')
        } else {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'Could not load similar artists. Check your connection and try again.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [source, retryTick])

  const visibleItems = items.filter((album) => !inListened(collection, album))

  return (
    <Sheet title="Find similar" onClose={onClose}>
      <div className="similar-source">
        <CoverArt src={source.coverUrl} title={source.title} className="sheet-row-cover" iconSize={18} />
        <div className="sheet-row-info">
          <span className="sheet-row-title">{source.title}</span>
          <span className="sheet-row-artist">{source.artist}</span>
        </div>
      </div>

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

      {loading ? (
        <ul className="sheet-list" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <li className="skeleton sheet-skeleton" key={item} />
          ))}
        </ul>
      ) : error && visibleItems.length === 0 ? (
        <div className="inline-message error" role="alert">
          <span>{error}</span>
          <button className="btn btn-secondary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
            Try Again
          </button>
        </div>
      ) : visibleItems.length > 0 ? (
        <>
          <p className="similar-label">From similar artists</p>
          {error ? <p className="sheet-hint">{error}</p> : null}
          <ul className="sheet-list">
            {visibleItems.map((album) => {
              const status = collectionStatus(collection, album)
              const meta = [displayYear(album), kindLabel(album)].filter(Boolean).join(' \u00b7 ')
              return (
                <li className="sheet-row" key={album.id}>
                  <CoverArt src={album.coverUrl} title={album.title} className="sheet-row-cover" iconSize={20} />
                  <div className="sheet-row-info">
                    <span className="sheet-row-title">{album.title}</span>
                    <span className="sheet-row-artist">{album.artist}</span>
                    <span className="sheet-row-meta">{meta}</span>
                  </div>
                  <a
                    className="icon-btn small-icon"
                    href={spotifyUrlFor(album)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${album.title} in Spotify`}
                    title="Spotify"
                  >
                    <IconArrowUpRight size={15} />
                  </a>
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
        </>
      ) : (
        <div className="sheet-state">
          <h3>No similar albums found</h3>
          <p>Try again later or explore the collection.</p>
        </div>
      )}
    </Sheet>
  )
}