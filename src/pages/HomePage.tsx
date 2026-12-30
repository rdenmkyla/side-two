import { useCallback, useEffect, useRef, useState } from 'react'
import { AlbumView } from '../components/AlbumView'
import { Brand } from '../components/Brand'
import { IconBookmark, IconStack } from '../components/Icons'
import { GENRES, TasteSheet } from '../components/TasteSheet'
import { DeezerError } from '../lib/deezer'
import {
  RecommendationError,
  RecommendationPool,
  type Recommendation,
  type RecommendationMode,
} from '../lib/recommend'
import { AuthError, hasStoredSession, isSpotifyConfigured, startLogin } from '../lib/spotifyAuth'
import { getTopArtists, type SpotifyArtist } from '../lib/spotifyApi'
import { readLibrary, toggleHeard, toggleSaved, type LibraryState } from '../lib/storage'
import { clearActive, readActive, saveActive, updateActiveSeen } from '../lib/active'

function describeError(err: unknown): string {
  if (err instanceof AuthError || err instanceof DeezerError || err instanceof RecommendationError) {
    return err.message
  }
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

function isExpiredSession(err: unknown): err is AuthError {
  return err instanceof AuthError && (err.code === 'NOT_LOGGED_IN' || err.code === 'SESSION_EXPIRED')
}

function normalizeSeed(mode: RecommendationMode, raw: string): string {
  return mode === 'similar' ? raw.trim() : raw.trim().toLowerCase()
}

type Props = {
  onOpenCollection: () => void
}

export function HomePage({ onOpenCollection }: Props) {
  const [loggedIn, setLoggedIn] = useState<boolean>(() => hasStoredSession())
  const [artists, setArtists] = useState<SpotifyArtist[] | null>(null)
  const [loading, setLoading] = useState<boolean>(() => hasStoredSession())
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
  const [busy, setBusy] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [bootKey, setBootKey] = useState(0)
  const [taste, setTaste] = useState<{ mode: RecommendationMode; seed: string }>({ mode: 'similar', seed: '' })
  const [sheetOpen, setSheetOpen] = useState(false)
  const [previous, setPrevious] = useState<Recommendation | null>(null)

  const poolRef = useRef<RecommendationPool | null>(null)
  const seenRef = useRef<string[]>([])
  const runIdRef = useRef(0)

  const leaveToLogin = useCallback((message: string) => {
    poolRef.current = null
    seenRef.current = []
    clearActive()
    setPrevious(null)
    runIdRef.current += 1
    setRecommendation(null)
    setBusy(false)
    setLoading(false)
    setExhausted(false)
    setError(null)
    setSheetOpen(false)
    setLoggedIn(false)
    setLoginError(message)
  }, [])

  // Saat pertama masuk: baca artis teratas, lalu langsung tampilkan satu album.
  useEffect(() => {
    if (!loggedIn) return
    let cancelled = false

    ;(async () => {
      try {
        const saved = readActive()
        if (saved) {
          const restoredSeen = saved.seenIds?.length
            ? [...new Set([...saved.seenIds, saved.recommendation.album.id])]
            : [saved.recommendation.album.id]
          const pool = new RecommendationPool(saved.mode, saved.seed, restoredSeen)
          poolRef.current = pool
          seenRef.current = restoredSeen
          updateActiveSeen(restoredSeen)
          setTaste({ mode: saved.mode, seed: saved.seed })
          setRecommendation(saved.recommendation)
          setLoading(false)
          const top = await getTopArtists(10).catch(() => null)
          if (!cancelled && top) setArtists(top)
          return
        }
        const top = await getTopArtists(10)
        if (cancelled) return
        setArtists(top)
        if (top.length === 0) {
          setLoading(false)
          return
        }
        const runId = runIdRef.current + 1
        runIdRef.current = runId
        const seed = top[0].name
        setTaste({ mode: 'similar', seed })
        const pool = new RecommendationPool('similar', seed)
        const first = await pool.next()
        if (cancelled || runIdRef.current !== runId) return
        poolRef.current = pool
        seenRef.current = [first.album.id]
        saveActive({ recommendation: first, mode: 'similar', seed, seenIds: [first.album.id] })
        setRecommendation(first)
        setLoading(false)
        void pool.prefetch()
      } catch (err) {
        if (cancelled) return
        setLoading(false)
        if (isExpiredSession(err)) {
          leaveToLogin(err.message)
          return
        }
        setError(describeError(err))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [loggedIn, bootKey, leaveToLogin])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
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

  async function runRecommendation(nextMode: RecommendationMode, rawSeed: string) {
    const seed = normalizeSeed(nextMode, rawSeed)
    setError(null)
    if (!seed) {
      setError(nextMode === 'similar' ? 'Pilih artis terlebih dahulu.' : 'Pilih genre terlebih dahulu.')
      return
    }

    const runId = runIdRef.current + 1
    runIdRef.current = runId
    poolRef.current = null
    setTaste({ mode: nextMode, seed })
    setExhausted(false)
    setPrevious(null)
    seenRef.current = []
    setLoading(true)
    setRecommendation(null)

    const pool = new RecommendationPool(nextMode, seed)
    try {
      const first = await pool.next()
      if (runIdRef.current !== runId) return
      poolRef.current = pool
      seenRef.current = [first.album.id]
      saveActive({ recommendation: first, mode: nextMode, seed, seenIds: [first.album.id] })
      setRecommendation(first)
      setLoading(false)
      void pool.prefetch()
    } catch (err) {
      if (runIdRef.current !== runId) return
      setLoading(false)
      if (isExpiredSession(err)) {
        leaveToLogin(err.message)
        return
      }
      setError(describeError(err))
    }
  }

  function handleRetry() {
    setError(null)
    if (taste.seed) {
      void runRecommendation(taste.mode, taste.seed)
      return
    }
    setLoading(true)
    setBootKey((key) => key + 1)
  }

  function handleApplyTaste(nextMode: RecommendationMode, rawSeed: string) {
    setSheetOpen(false)
    void runRecommendation(nextMode, rawSeed)
  }

  function handlePickGenre(genre: string) {
    void runRecommendation('explore', genre)
  }

  async function handleNext() {
    const pool = poolRef.current
    if (!pool) return
    setError(null)
    setBusy(true)
    const runId = runIdRef.current
    try {
      const next = await pool.next()
      if (runIdRef.current !== runId) return
      setPrevious((current) => recommendation ?? current)
      seenRef.current = [...new Set([...seenRef.current, next.album.id])]
      saveActive({ recommendation: next, mode: taste.mode, seed: taste.seed, seenIds: seenRef.current })
      setRecommendation(next)
      setBusy(false)
      void pool.prefetch()
    } catch (err) {
      if (runIdRef.current !== runId) return
      setBusy(false)
      if (isExpiredSession(err)) {
        leaveToLogin(err.message)
        return
      }
      if (err instanceof RecommendationError && err.code === 'EXHAUSTED') setExhausted(true)
      setError(describeError(err))
    }
  }

  function handleUndo() {
    if (!previous) return
    setExhausted(false)
    setError(null)
    setRecommendation(previous)
    setPrevious(null)
    saveActive({ recommendation: previous, mode: taste.mode, seed: taste.seed, seenIds: seenRef.current })
  }

  function handleOpenSpotify() {
    if (!recommendation) return
    const id = recommendation.album.id
    if (!library.heard.includes(id)) setLibrary(toggleHeard(id))
  }

  function handleToggleSaved() {
    if (!recommendation) return
    setLibrary(toggleSaved(recommendation.album.id))
  }

  const saved = recommendation !== null && library.saved.includes(recommendation.album.id)
  const noArtists = artists !== null && artists.length === 0 && !loading

  if (!loggedIn) {
    return (
      <div className="shell shell-login shell-center">
        <header className="topbar">
          <Brand />
        </header>

        <main className="main">
          <section className="login">
            <div className="login-art" aria-hidden="true">
              <svg viewBox="0 0 300 224" role="presentation">
                <defs>
                  <linearGradient id="art-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ff8fc4" />
                    <stop offset="0.55" stopColor="#b79cff" />
                    <stop offset="1" stopColor="#7c5cf6" />
                  </linearGradient>
                </defs>
                <g transform="translate(198 112)">
                  <circle r="96" fill="#131316" />
                  <circle r="84" fill="none" stroke="#2b2b32" strokeWidth="1.5" />
                  <circle r="72" fill="none" stroke="#2b2b32" strokeWidth="1.5" />
                  <circle r="60" fill="none" stroke="#2b2b32" strokeWidth="1.5" />
                  <circle r="30" fill="#c4b5fd" />
                  <circle r="5" fill="#131316" />
                  <circle
                    cx="0"
                    cy="0"
                    r="95"
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="150 447"
                    transform="rotate(-70)"
                  />
                </g>
                <g transform="translate(10 40) rotate(-8 76 76)">
                  <rect width="152" height="152" rx="30" fill="#ffffff" opacity="0.94" />
                  <rect x="10" y="10" width="132" height="132" rx="22" fill="url(#art-grad)" />
                  <circle cx="104" cy="44" r="20" fill="#ffffff" opacity="0.9" />
                  <rect x="26" y="98" width="66" height="9" rx="4.5" fill="#ffffff" opacity="0.92" />
                  <rect x="26" y="114" width="42" height="7" rx="3.5" fill="#ffffff" opacity="0.55" />
                </g>
              </svg>
            </div>

            <h1 className="login-title">Satu album baru, sesuai selera Anda.</h1>
            <p className="lead">
              Masuk dengan Spotify. Side Two membaca artis yang biasa Anda dengarkan, lalu memilihkan satu album untuk
              Anda.
            </p>
            <button className="btn btn-dark btn-lg" type="button" onClick={() => void handleLogin()}>
              Masuk dengan Spotify
            </button>
            <p className="hint">Side Two hanya membaca artis teratas Anda. Tanpa posting, tanpa mengubah playlist.</p>
            {loginError && (
              <p className="notice" role="alert">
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
        </main>

        <footer className="footer">Data dari Spotify dan Deezer.</footer>
      </div>
    )
  }

  return (
    <div className="shell shell-album">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {recommendation && (
            <button
              className={`round-btn${saved ? ' round-btn-active' : ''}`}
              type="button"
              aria-pressed={saved}
              aria-label={saved ? 'Hapus dari koleksi' : 'Simpan ke koleksi'}
              title={saved ? 'Tersimpan di koleksi' : 'Simpan ke koleksi'}
              onClick={handleToggleSaved}
            >
              <IconBookmark size={17} filled={saved} />
            </button>
          )}
          <button
            className="round-btn"
            type="button"
            aria-label="Koleksi album tersimpan"
            title="Koleksi (L)"
            onClick={onOpenCollection}
          >
            <IconStack size={17} />
          </button>
        </div>
      </header>

      <main className="main">
        {loading ? (
          <section className="loading" aria-busy="true" aria-live="polite">
            <div className="skeleton skeleton-disc" />
            <div className="skeleton skeleton-line" style={{ width: '64%', margin: '28px auto 0' }} />
            <div className="skeleton skeleton-line" style={{ width: '36%', margin: '10px auto 0' }} />
            <p className="loading-text">
              <span className="spinner" aria-hidden="true" />
              Menyiapkan album untuk Anda…
            </p>
          </section>
        ) : recommendation ? (
          <AlbumView
            recommendation={recommendation}
            busy={busy}
            exhausted={exhausted}
            error={error}
            canUndo={previous !== null}
            onOpenSpotify={handleOpenSpotify}
            onChange={() => void handleNext()}
            onUndo={handleUndo}
            onOpenTaste={() => setSheetOpen(true)}
          />
        ) : noArtists && !error ? (
          <section className="picker">
            <h1 className="picker-title">Pilih genre untuk mulai</h1>
            <p className="lead">
              Riwayat mendengarkan di Spotify masih sedikit. Pilih satu genre, Side Two carikan albumnya.
            </p>
            <div className="chips">
              {GENRES.map((genre) => (
                <button key={genre} className="chip" type="button" onClick={() => handlePickGenre(genre)}>
                  {genre}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section className="error-view">
            <h1 className="error-title">Belum bisa menampilkan album</h1>
            <p className="error-text" role="alert">
              {error ?? 'Terjadi kesalahan. Silakan coba lagi.'}
            </p>
            <div className="stack-actions">
              <button className="btn btn-dark" type="button" onClick={handleRetry}>
                Coba lagi
              </button>
              <button className="btn btn-soft" type="button" onClick={() => setSheetOpen(true)}>
                Ubah selera
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">Data dari Spotify dan Deezer.</footer>

      {sheetOpen && (
        <TasteSheet
          artists={artists}
          initialMode={taste.mode}
          initialSeed={taste.seed}
          busy={loading}
          onClose={() => setSheetOpen(false)}
          onApply={handleApplyTaste}
        />
      )}
    </div>
  )
}