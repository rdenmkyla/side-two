import { useEffect, useRef, useState } from 'react'
import { AlbumView } from '../components/AlbumView'
import { GENRES, SetupPanel } from '../components/SetupPanel'
import { DeezerError } from '../lib/deezer'
import {
  RecommendationError,
  RecommendationPool,
  type Recommendation,
  type RecommendationMode,
} from '../lib/recommend'
import { AuthError, hasStoredSession, isSpotifyConfigured, logout, startLogin } from '../lib/spotifyAuth'
import { getTopArtists, type SpotifyArtist } from '../lib/spotifyApi'
import {
  readLibrary,
  toggleDisliked,
  toggleHeard,
  toggleLiked,
  toggleSaved,
  type LibraryState,
} from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError || err instanceof DeezerError || err instanceof RecommendationError) {
    return err.message
  }
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

function isExpiredSession(err: unknown): err is AuthError {
  return err instanceof AuthError && (err.code === 'NOT_LOGGED_IN' || err.code === 'SESSION_EXPIRED')
}

type Props = {
  onOpenCollection: () => void
}

export function HomePage({ onOpenCollection }: Props) {
  const [loggedIn, setLoggedIn] = useState<boolean>(() => hasStoredSession())
  const [artists, setArtists] = useState<SpotifyArtist[] | null>(null)
  const [artistsLoading, setArtistsLoading] = useState<boolean>(() => hasStoredSession())
  const [artistsError, setArtistsError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [mode, setMode] = useState<RecommendationMode>('similar')
  const [selectedArtist, setSelectedArtist] = useState('')
  const [customArtist, setCustomArtist] = useState('')
  const [selectedGenre, setSelectedGenre] = useState(GENRES[0])

  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [busy, setBusy] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const poolRef = useRef<RecommendationPool | null>(null)
  const runIdRef = useRef(0)

  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false

    getTopArtists(10)
      .then((result) => {
        if (cancelled) return
        setArtists(result)
        setArtistsError(null)
        setArtistsLoading(false)
        setSelectedArtist((current) => {
          if (current && result.some((artist) => artist.name === current)) return current
          return result[0]?.name ?? ''
        })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setArtists(null)
        setArtistsError(isExpiredSession(err) ? null : describeError(err))
        setArtistsLoading(false)
        if (isExpiredSession(err)) {
          poolRef.current = null
          setRecommendation(null)
          setBusy(false)
          setLoggedIn(false)
          setLoginError(err.message)
        }
      })

    return () => {
      cancelled = true
    }
  }, [loggedIn, reloadKey])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }
      if (event.key === 'l' || event.key === 'L') {
        event.preventDefault()
        onOpenCollection()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onOpenCollection])

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  function handleReloadArtists() {
    setArtistsLoading(true)
    setArtistsError(null)
    setReloadKey((key) => key + 1)
  }

  function leaveToLogin(message: string) {
    poolRef.current = null
    runIdRef.current += 1
    setRecommendation(null)
    setBusy(false)
    setExhausted(false)
    setActionError(null)
    setLoggedIn(false)
    setLoginError(message)
  }

  function handleLogout() {
    poolRef.current = null
    runIdRef.current += 1
    logout()
    setLoggedIn(false)
    setArtists(null)
    setArtistsLoading(false)
    setArtistsError(null)
    setSelectedArtist('')
    setCustomArtist('')
    setRecommendation(null)
    setBusy(false)
    setExhausted(false)
    setActionError(null)
    setLoginError(null)
  }

  function handleModeChange(nextMode: RecommendationMode) {
    setMode(nextMode)
    setActionError(null)
  }

  function handleSelectArtist(name: string) {
    setSelectedArtist(name)
    setCustomArtist('')
    setActionError(null)
  }

  function handleCustomArtistChange(value: string) {
    setCustomArtist(value)
    setActionError(null)
  }

  function handleSelectGenre(genre: string) {
    setSelectedGenre(genre)
    setActionError(null)
  }

  async function runRecommendation(nextMode: RecommendationMode, rawSeed: string) {
    const seed = nextMode === 'similar' ? rawSeed.trim() : rawSeed.trim().toLowerCase()
    setActionError(null)
    if (!seed) {
      setActionError('Pilih artis terlebih dahulu.')
      return
    }

    const runId = runIdRef.current + 1
    runIdRef.current = runId
    setBusy(true)
    setExhausted(false)
    const pool = new RecommendationPool(nextMode, seed)

    try {
      const first = await pool.next()
      if (runIdRef.current !== runId) return
      poolRef.current = pool
      setRecommendation(first)
      setBusy(false)
      void pool.prefetch()
    } catch (err) {
      if (runIdRef.current !== runId) return
      setBusy(false)
      if (isExpiredSession(err)) {
        leaveToLogin(err.message)
        return
      }
      setActionError(describeError(err))
    }
  }

  function handleStart() {
    const seed = mode === 'similar' ? customArtist.trim() || selectedArtist : selectedGenre
    void runRecommendation(mode, seed)
  }

  function handleSelectSeed(artist: string) {
    const name = artist.trim()
    if (!name) return
    setMode('similar')
    setSelectedArtist(name)
    setCustomArtist('')
    void runRecommendation('similar', name)
  }

  async function handleNext() {
    const pool = poolRef.current
    if (!pool) return
    setActionError(null)
    setBusy(true)

    try {
      const next = await pool.next()
      setRecommendation(next)
      setBusy(false)
      void pool.prefetch()
    } catch (err) {
      setBusy(false)
      if (isExpiredSession(err)) {
        leaveToLogin(err.message)
        return
      }
      if (err instanceof RecommendationError && err.code === 'EXHAUSTED') setExhausted(true)
      setActionError(describeError(err))
    }
  }

  function handleBack() {
    poolRef.current = null
    setRecommendation(null)
    setExhausted(false)
    setActionError(null)
  }

  function handleToggleSaved() {
    if (!recommendation) return
    setLibrary(toggleSaved(recommendation.album.id))
  }

  function handleToggleHeard() {
    if (!recommendation) return
    setLibrary(toggleHeard(recommendation.album.id))
  }

  function handleToggleLiked() {
    if (!recommendation) return
    setLibrary(toggleLiked(recommendation.album.id))
  }

  function handleToggleDisliked() {
    if (!recommendation) return
    setLibrary(toggleDisliked(recommendation.album.id))
  }

  const currentId = recommendation?.album.id ?? null
  const saved = currentId !== null && library.saved.includes(currentId)
  const heard = currentId !== null && library.heard.includes(currentId)
  const liked = currentId !== null && library.liked.includes(currentId)
  const disliked = currentId !== null && library.disliked.includes(currentId)

  return (
    <div className="page">
      <header className="site-header">
        <div className="brand-row">
          <span className="brand">Side Two</span>
          <button className="nav-link" type="button" onClick={onOpenCollection}>
            Koleksi
            <kbd className="nav-key" aria-hidden="true">
              L
            </kbd>
          </button>
        </div>
        <span className="brand-tag">Your taste, one layer deeper.</span>
      </header>

      <main className="main">
        {!loggedIn ? (
          <section className="panel">
            <p className="eyebrow">Mulai</p>
            <h1 className="title">Satu album, satu langkah lebih dalam.</h1>
            <p className="lead">
              Masuk dengan Spotify. Side Two membaca artis yang sering Anda dengarkan, lalu memilihkan satu album.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => void handleLogin()}>
              Masuk dengan Spotify
            </button>
            {loginError && (
              <p className="error" role="alert">
                {loginError}
              </p>
            )}
            {!isSpotifyConfigured() && (
              <p className="hint">
                VITE_SPOTIFY_CLIENT_ID belum diatur. Salin .env.example menjadi .env, lalu isi Client ID dari Spotify
                Developer Dashboard.
              </p>
            )}
          </section>
        ) : recommendation ? (
          <AlbumView
            recommendation={recommendation}
            busy={busy}
            exhausted={exhausted}
            error={actionError}
            saved={saved}
            heard={heard}
            liked={liked}
            disliked={disliked}
            onToggleSaved={handleToggleSaved}
            onToggleHeard={handleToggleHeard}
            onToggleLiked={handleToggleLiked}
            onToggleDisliked={handleToggleDisliked}
            onChange={() => void handleNext()}
            onBack={handleBack}
            onSelectSeed={handleSelectSeed}
          />
        ) : (
          <SetupPanel
            artists={artists}
            artistsLoading={artistsLoading}
            artistsError={artistsError}
            mode={mode}
            onModeChange={handleModeChange}
            selectedArtist={selectedArtist}
            onSelectArtist={handleSelectArtist}
            customArtist={customArtist}
            onCustomArtistChange={handleCustomArtistChange}
            selectedGenre={selectedGenre}
            onSelectGenre={handleSelectGenre}
            busy={busy}
            error={actionError}
            onStart={handleStart}
            onReloadArtists={handleReloadArtists}
            onLogout={handleLogout}
          />
        )}
      </main>

      <footer className="footer">Data dari Spotify dan Deezer.</footer>
    </div>
  )
}
