import { useEffect, useRef, useState } from 'react'
import type { CatalogAlbum } from '../lib/catalog'
import type { Rating } from '../lib/storage'
import { useOverlayBack } from '../lib/useBack'
import { IconArrowLeft, IconNote } from './Icons'

type Props = {
  album: CatalogAlbum
  mode: 'heard' | 'edit'
  initialRating?: Rating
  initialNote?: string
  onClose: () => void
  onSave: (rating: Rating | undefined, note: string) => void
  onSkip?: () => void
}

const OPTIONS: { value: Rating; label: string }[] = [
  { value: 'like', label: 'Suka' },
  { value: 'ok', label: 'Biasa' },
  { value: 'dislike', label: 'Tidak' },
]

export function NoteSheet({ album, mode, initialRating, initialNote = '', onClose, onSave, onSkip }: Props) {
  const [rating, setRating] = useState<Rating | undefined>(initialRating)
  const [note, setNote] = useState(initialNote.slice(0, 140))
  const dialogRef = useRef<HTMLElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const requestClose = useOverlayBack(true, onClose)

  useEffect(() => {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        requestClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
      restoreFocusRef.current?.focus()
    }
  }, [requestClose])

  const artistLine = album.artists.join(', ')
  const canSave = mode === 'edit' || Boolean(rating) || note.trim().length > 0

  return (
    <div className="sheet-backdrop" role="presentation" onClick={requestClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Catatan ${album.title}`}
        ref={dialogRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-top">
          <button className="icon-btn" type="button" onClick={requestClose} aria-label="Kembali" title="Kembali">
            <IconArrowLeft size={18} />
          </button>
          <p className="sheet-label">Catatan</p>
          <span className="album-detail-spacer" aria-hidden="true" />
        </div>

        <div className="sheet-album">
          {album.coverUrl ? (
            <img className="sheet-cover" src={album.coverUrl} alt="" width={64} height={64} />
          ) : (
            <span className="sheet-cover sheet-cover-empty" aria-hidden="true">
              <IconNote size={24} />
            </span>
          )}
          <div>
            <h2 className="sheet-album-title">{album.title}</h2>
            <p className="sheet-album-artist">{artistLine}</p>
          </div>
        </div>

        <div className="note-field">
          <h3 className="section-title">Bagaimana album ini?</h3>
          <div className="note-options" role="group" aria-label="Penilaian album">
            {OPTIONS.map((option) => (
              <button
                key={option.value}
                className={`note-option${rating === option.value ? ' note-option-active' : ''}`}
                type="button"
                onClick={() => setRating((current) => (current === option.value ? undefined : option.value))}
                aria-pressed={rating === option.value}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="note-field">
          <label className="section-title" htmlFor="note-input">
            Satu kalimat
          </label>
          <textarea
            id="note-input"
            className="note-input"
            value={note}
            maxLength={140}
            rows={3}
            onChange={(event) => setNote(event.target.value.slice(0, 140))}
            placeholder="Tulis kesanmu tentang album ini"
          />
          <p className="note-count" aria-live="polite">
            {note.length}/140
          </p>
        </div>

        <div className="sheet-actions">
          <button
            className="btn btn-primary btn-block"
            type="button"
            onClick={() => onSave(rating, note)}
            disabled={!canSave}
            title={!canSave ? 'Pilih penilaian atau tulis catatan dulu' : undefined}
          >
            {mode === 'heard' ? 'Simpan ke rak' : 'Simpan perubahan'}
          </button>
          {mode === 'heard' && onSkip && (
            <button className="btn btn-secondary btn-block" type="button" onClick={onSkip}>
              Lewati catatan
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
