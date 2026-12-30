import { useEffect, useRef, useState } from 'react'
import type { RecommendationMode } from '../lib/recommend'
import type { SpotifyArtist } from '../lib/spotifyApi'

export const GENRES = [
  'Pop',
  'Rock',
  'Hip Hop',
  'R&B',
  'Alternative',
  'Electro',
  'Folk',
  'Jazz',
  'Metal',
  'Soul & Funk',
  'Reggae',
  'Blues',
]

type Props = {
  artists: SpotifyArtist[] | null
  initialMode: RecommendationMode
  initialSeed: string
  busy: boolean
  onClose: () => void
  onApply: (mode: RecommendationMode, seed: string) => void
}

function initialTaste(artists: SpotifyArtist[] | null, mode: RecommendationMode, seed: string) {
  const saved = seed.trim()
  if (mode === 'explore') {
    return {
      artist: artists?.[0]?.name ?? '',
      customArtist: '',
      genre: GENRES.includes(saved) ? saved : GENRES[0],
    }
  }
  const listed = Boolean(saved && artists?.some((item) => item.name === saved))
  return {
    artist: listed ? saved : (artists?.[0]?.name ?? ''),
    customArtist: saved && !listed ? saved : '',
    genre: GENRES[0],
  }
}

export function TasteSheet({ artists, initialMode, initialSeed, busy, onClose, onApply }: Props) {
  const [initial] = useState(() => initialTaste(artists, initialMode, initialSeed))
  const [tab, setTab] = useState<RecommendationMode>(initialMode)
  const [artist, setArtist] = useState(initial.artist)
  const [customArtist, setCustomArtist] = useState(initial.customArtist)
  const [genre, setGenre] = useState(initial.genre)

  const sheetRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const sheet = sheetRef.current
    const focusable = () =>
      sheet
        ? Array.from(
            sheet.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
        : []
    focusable()[0]?.focus()

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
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
  }, [onClose])

  const seed = tab === 'similar' ? customArtist.trim() || artist : genre
  const canApply = Boolean(seed) && !busy

  function handleApply() {
    if (!canApply) return
    onApply(tab, seed)
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="taste-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <h2 className="sheet-title" id="taste-title">
          Ubah selera
        </h2>
        <p className="sheet-sub">Mulai dari artis yang Anda suka, atau jelajahi genre baru.</p>

        <div className="tabs" role="tablist" aria-label="Sumber rekomendasi">
          <button
            type="button"
            role="tab"
            id="tab-artist"
            aria-selected={tab === 'similar'}
            aria-controls="panel-artist"
            className="tab"
            onClick={() => setTab('similar')}
          >
            Artis
          </button>
          <button
            type="button"
            role="tab"
            id="tab-genre"
            aria-selected={tab === 'explore'}
            aria-controls="panel-genre"
            className="tab"
            onClick={() => setTab('explore')}
          >
            Genre
          </button>
        </div>

        {tab === 'similar' ? (
          <div className="sheet-body" id="panel-artist" role="tabpanel" aria-labelledby="tab-artist">
            {artists && artists.length > 0 ? (
              <div className="field">
                <span className="field-label">Artis teratas Anda</span>
                <div className="chips">
                  {artists.map((item) => {
                    const active = !customArtist.trim() && artist === item.name
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`chip${active ? ' chip-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => {
                          setArtist(item.name)
                          setCustomArtist('')
                        }}
                        disabled={busy}
                      >
                        {item.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <p className="sheet-note">
                Riwayat artis di Spotify masih sedikit. Ketik nama artis di bawah, atau pindah ke tab Genre.
              </p>
            )}

            <label className="field">
              <span className="field-label">Atau ketik artis lain</span>
              <input
                className="input"
                type="text"
                value={customArtist}
                onChange={(event) => setCustomArtist(event.target.value)}
                placeholder="Nama artis"
                maxLength={100}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
            </label>
          </div>
        ) : (
          <div className="sheet-body" id="panel-genre" role="tabpanel" aria-labelledby="tab-genre">
            <div className="field">
              <span className="field-label">Pilih genre</span>
              <div className="chips">
                {GENRES.map((item) => {
                  const active = genre === item
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`chip${active ? ' chip-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setGenre(item)}
                      disabled={busy}
                    >
                      {item}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <div className="sheet-actions">
          <button className="btn btn-dark" type="button" onClick={handleApply} disabled={!canApply}>
            Tampilkan album
          </button>
          <button className="btn btn-soft btn-compact" type="button" onClick={onClose}>
            Batal
          </button>
        </div>
      </div>
    </div>
  )
}