import type { RecommendationMode } from '../lib/recommend'
import type { SpotifyArtist } from '../lib/spotifyApi'

export const GENRES = [
  'Indie Rock',
  'Alternative Rock',
  'Rock',
  'Pop',
  'Jazz',
  'Hip Hop',
  'Electronic',
  'Folk',
  'Metal',
  'Soul',
  'Ambient',
  'Dangdut',
]

type Props = {
  artists: SpotifyArtist[] | null
  artistsLoading: boolean
  artistsError: string | null
  mode: RecommendationMode
  onModeChange: (mode: RecommendationMode) => void
  selectedArtist: string
  onSelectArtist: (name: string) => void
  customArtist: string
  onCustomArtistChange: (value: string) => void
  selectedGenre: string
  onSelectGenre: (genre: string) => void
  busy: boolean
  error: string | null
  onStart: () => void
  onReloadArtists: () => void
  onLogout: () => void
}

export function SetupPanel({
  artists,
  artistsLoading,
  artistsError,
  mode,
  onModeChange,
  selectedArtist,
  onSelectArtist,
  customArtist,
  onCustomArtistChange,
  selectedGenre,
  onSelectGenre,
  busy,
  error,
  onStart,
  onReloadArtists,
  onLogout,
}: Props) {
  const seed = mode === 'similar' ? customArtist.trim() || selectedArtist : selectedGenre
  const canStart = Boolean(seed) && !busy

  return (
    <section className="panel">
      <p className="eyebrow">Rekomendasi</p>
      <h1 className="title">Pilih titik awal</h1>

      <div className="segmented" role="group" aria-label="Mode rekomendasi">
        <button
          type="button"
          className={`segment${mode === 'similar' ? ' segment-active' : ''}`}
          aria-pressed={mode === 'similar'}
          onClick={() => onModeChange('similar')}
          disabled={busy}
        >
          Sesuai Selera
        </button>
        <button
          type="button"
          className={`segment${mode === 'explore' ? ' segment-active' : ''}`}
          aria-pressed={mode === 'explore'}
          onClick={() => onModeChange('explore')}
          disabled={busy}
        >
          Eksplorasi Genre
        </button>
      </div>

      {mode === 'similar' ? (
        <>
          <div className="field">
            <span className="field-label">Artis teratas Anda</span>
            {artistsLoading && <p className="muted">Memuat artis...</p>}
            {!artistsLoading && artistsError && (
              <p className="error" role="alert">
                {artistsError}
              </p>
            )}
            {!artistsLoading && !artistsError && artists && artists.length === 0 && (
              <p className="muted">Belum ada data artis. Ketik nama artis secara manual di bawah.</p>
            )}
            {!artistsLoading && !artistsError && artists && artists.length > 0 && (
              <div className="chip-group">
                {artists.map((artist) => {
                  const active = !customArtist && selectedArtist === artist.name
                  return (
                    <button
                      key={artist.id}
                      type="button"
                      className={`chip${active ? ' chip-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => onSelectArtist(artist.name)}
                      disabled={busy}
                    >
                      {artist.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <label className="field">
            <span className="field-label">Atau ketik artis lain</span>
            <input
              className="input"
              type="text"
              value={customArtist}
              onChange={(event) => onCustomArtistChange(event.target.value)}
              placeholder="Nama artis"
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
            />
          </label>
        </>
      ) : (
        <div className="field">
          <span className="field-label">Pilih genre</span>
          <div className="chip-group">
            {GENRES.map((genre) => {
              const active = selectedGenre === genre
              return (
                <button
                  key={genre}
                  type="button"
                  className={`chip${active ? ' chip-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onSelectGenre(genre)}
                  disabled={busy}
                >
                  {genre}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <button className="btn btn-primary btn-block" type="button" onClick={onStart} disabled={!canStart}>
        {busy ? 'Mencari album...' : 'Tampilkan Rekomendasi'}
      </button>

      <div className="actions">
        {mode === 'similar' && (
          <button className="btn btn-text" type="button" onClick={onReloadArtists} disabled={artistsLoading || busy}>
            Muat ulang artis
          </button>
        )}
        <button className="btn btn-text" type="button" onClick={onLogout} disabled={busy}>
          Keluar
        </button>
      </div>
    </section>
  )
}