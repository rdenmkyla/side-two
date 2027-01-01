import { useState } from 'react'
import { normalizeText } from '../lib/albums'
import { IconClose, IconSearch } from './Icons'
import { Sheet } from './Sheet'

type Props = {
  genres: string[]
  selected: string[]
  title?: string
  studioOnly?: boolean
  onToggleStudioOnly?: () => void
  onApply: (genres: string[]) => void
  onClose: () => void
}

export function GenreSheet({ genres, selected, title = 'Filter by Genre', studioOnly = false, onToggleStudioOnly, onApply, onClose }: Props) {
  const [draft, setDraft] = useState<string[]>(selected)
  const [query, setQuery] = useState('')

  const needle = normalizeText(query)
  const visible = genres.filter(
    (genre) => draft.includes(genre) || !needle || normalizeText(genre).includes(needle),
  )
  const ordered = [...visible].sort((left, right) => {
    const leftSelected = draft.includes(left)
    const rightSelected = draft.includes(right)
    if (leftSelected === rightSelected) return 0
    return leftSelected ? -1 : 1
  })

  function toggle(genre: string) {
    setDraft((current) => (current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre]))
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="button" onClick={() => onApply(draft)}>
            Apply
          </button>
        </>
      }
    >
      <div className="search-box genre-search">
        <IconSearch size={16} />
        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search genres"
          aria-label="Search genres"
          autoComplete="off"
        />
        {query ? (
          <button
            className="clear-btn"
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear genre search"
          >
            <IconClose size={15} />
          </button>
        ) : null}
      </div>

      {onToggleStudioOnly ? (
        <button
          className={`studio-toggle${studioOnly ? ' studio-toggle-on' : ''}`}
          type="button"
          role="switch"
          aria-checked={studioOnly}
          onClick={onToggleStudioOnly}
        >
          <span className="studio-toggle-text">
            <span className="studio-toggle-title">Studio only</span>
            <span className="studio-toggle-hint">Hide live, acoustic, sessions and soundtracks</span>
          </span>
          <span className="studio-toggle-track" aria-hidden="true">
            <span className="studio-toggle-thumb" />
          </span>
        </button>
      ) : null}

      <p className="sheet-hint">Choose one or more genres. Leave all unselected to see all genres.</p>
      <div className="chip-wrap sheet-chips" role="group" aria-label="Genres">
        <button
          className={`chip${draft.length === 0 ? ' chip-active' : ''}`}
          type="button"
          aria-pressed={draft.length === 0}
          onClick={() => setDraft([])}
        >
          All genres
        </button>
        {ordered.map((genre) => {
          const active = draft.includes(genre)
          return (
            <button
              key={genre}
              className={`chip${active ? ' chip-active' : ''}`}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(genre)}
            >
              {genre}
            </button>
          )
        })}
      </div>
      {ordered.length === 0 && needle ? <p className="sheet-hint">No genres match your search.</p> : null}
    </Sheet>
  )
}