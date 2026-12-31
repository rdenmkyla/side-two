import { useState } from 'react'
import { Sheet } from './Sheet'

type Props = {
  genres: string[]
  selected: string[]
  title?: string
  onApply: (genres: string[]) => void
  onClose: () => void
}

export function GenreSheet({ genres, selected, title = 'Filter by Genre', onApply, onClose }: Props) {
  const [draft, setDraft] = useState<string[]>(selected)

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
        {genres.map((genre) => {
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
    </Sheet>
  )
}