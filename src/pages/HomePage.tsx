import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowRight, IconArrowUpRight, IconBookmark } from '../components/Icons'
import { CURATED_ALBUMS } from '../data/curated'
import { lookupAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import { haptic, showToast } from '../lib/toast'
import { forgetSavedAlbum, readSavedItems, rememberSavedAlbum, toggleSaved } from '../lib/storage'

function describeError(err: unknown): string {
  if (err instanceof AuthError) return err.message
  return 'Terjadi kesalahan. Coba lagi.'
}

function pickInitialCuratedIndex(): number {
  const total = CURATED_ALBUMS.length
  try {
    const last = Number(sessionStorage.getItem('side-two:last-curated') ?? -1)
    let index = Math.floor(Math.random() * total)
    if (total > 1 && index === last) index = (index + 1) % total
    return index
  } catch {
    return Math.floor(Math.random() * total)
  }
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return /iPad|iPhone|iPod/.test(ua) && /Safari/.test(ua) && !standalone
}

type HomeProps = {
  canInstall?: boolean
  onInstall?: () => void
}

export function HomePage({ canInstall = false, onInstall }: HomeProps) {
  const [loggedIn] = useState(() => hasStoredSession())
  const [savedItems, setSavedItems] = useState<CatalogAlbum[]>(() => readSavedItems())
  const [loginError, setLoginError] = useState<string | null>(null)
  const [dailyIndex, setDailyIndex] = useState(pickInitialCuratedIndex)
  const [dailyAlbum, setDailyAlbum] = useState<CatalogAlbum | null>(null)
  const [dailyLoading, setDailyLoading] = useState(true)
  const [dailyError, setDailyError] = useState<string | null>(null)
  const [detailAlbum, setDetailAlbum] = useState<CatalogAlbum | null>(null)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startXRef = useRef(0)
  const dragXRef = useRef(0)
  const draggingRef = useRef(false)
  const movedRef = useRef(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const [stretch, setStretch] = useState(0)
  const [stretching, setStretching] = useState(false)
  const stretchValueRef = useRef(0)
  const stretchTimerRef = useRef<number | null>(null)
  const dailyCacheRef = useRef<Map<number, CatalogAlbum>>(new Map())

  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let startY = 0
    let startX = 0
    let active = false
    const setValue = (value: number) => {
      stretchValueRef.current = value
      setStretch(value)
      setStretching(value !== 0)
    }
    const isCover = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest('.daily-cover-wrap'))
    function onTouchStart(event: TouchEvent) {
      if (event.touches.length !== 1 || isCover(event.target)) return
      startY = event.touches[0].clientY
      startX = event.touches[0].clientX
      active = true
    }
    function onTouchMove(event: TouchEvent) {
      if (!active || event.touches.length !== 1) return
      const dy = event.touches[0].clientY - startY
      const dx = event.touches[0].clientX - startX
      if (Math.abs(dy) < Math.abs(dx)) return
      if (event.cancelable) event.preventDefault()
      setValue(dy > 0 ? Math.min(0.06, dy / 1300) : Math.max(-0.025, dy / 3000))
    }
    function onTouchEnd() {
      if (!active) return
      active = false
      setValue(0)
    }
    function onWheel(event: WheelEvent) {
      if (event.cancelable) event.preventDefault()
      const value = event.deltaY > 0 ? Math.max(-0.03, -event.deltaY / 5000) : Math.min(0.06, -event.deltaY / 3000)
      setValue(value)
      if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current)
      stretchTimerRef.current = window.setTimeout(() => setValue(0), 140)
    }
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      el.removeEventListener('wheel', onWheel)
      if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current)
    }
  }, [])

  const dateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
    } catch {
      return ''
    }
  }, [])

  const refreshSaved = useCallback(() => {
    setSavedItems(readSavedItems())
  }, [])

  const loadDaily = useCallback(async (index: number) => {
    const cached = dailyCacheRef.current.get(index)
    if (cached) {
      setDailyError(null)
      setDailyAlbum(cached)
      setDailyLoading(false)
      return
    }
    setDailyLoading(true)
    setDailyError(null)
    const curated = CURATED_ALBUMS[index]
    try {
      const found = await lookupAlbum(curated.title, curated.artist)
      const matched = await matchToSpotify(found)
      const album = matched ?? withSearchLink(deezerToCatalog(found))
      dailyCacheRef.current.set(index, album)
      setDailyAlbum(album)
      const nextIndex = (index + 1) % CURATED_ALBUMS.length
      if (!dailyCacheRef.current.has(nextIndex)) {
        void (async () => {
          try {
            const nextCurated = CURATED_ALBUMS[nextIndex]
            const nextFound = await lookupAlbum(nextCurated.title, nextCurated.artist)
            const nextMatched = await matchToSpotify(nextFound)
            const nextAlbum = nextMatched ?? withSearchLink(deezerToCatalog(nextFound))
            dailyCacheRef.current.set(nextIndex, nextAlbum)
            if (nextAlbum.coverUrl) {
              const img = new Image()
              img.src = nextAlbum.coverUrl
            }
          } catch {
            // prefetch opsional
          }
        })()
      }
    } catch {
      setDailyError('Best Album of All Time belum bisa dimuat. Coba lagi.')
      setDailyAlbum(null)
    } finally {
      setDailyLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) return loadDaily(dailyIndex)
    })
    return () => {
      active = false
    }
  }, [dailyIndex, loadDaily])

  useEffect(() => {
    try {
      sessionStorage.setItem('side-two:last-curated', String(dailyIndex))
    } catch {
      // abaikan
    }
  }, [dailyIndex])

  const savedIds = useMemo(() => new Set(savedItems.map((item) => item.id)), [savedItems])

  function handleSave(album: CatalogAlbum) {
    const wasSaved = savedIds.has(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    refreshSaved()
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
  }

  function nextDaily() {
    setDailyIndex((index) => (index + 1) % CURATED_ALBUMS.length)
  }

  function handleSwipeStart(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    startXRef.current = event.clientX
    draggingRef.current = true
    movedRef.current = false
    setDragging(true)
  }

  function handleSwipeMove(event: React.PointerEvent<HTMLButtonElement>) {
    if (!draggingRef.current) return
    const dx = event.clientX - startXRef.current
    if (Math.abs(dx) > 8) movedRef.current = true
    dragXRef.current = dx
    setDragX(dx)
  }

  function finishSwipe(direction?: 'left' | 'right') {
    if (!draggingRef.current) return
    draggingRef.current = false
    setDragging(false)
    if (!dailyAlbum) {
      dragXRef.current = 0
      setDragX(0)
      return
    }
    const dx = dragXRef.current
    const dir = direction ?? (dx > 80 ? 'right' : dx < -80 ? 'left' : null)
    if (!dir) {
      dragXRef.current = 0
      setDragX(0)
      return
    }
    if (dir === 'right') {
      if (!savedIds.has(dailyAlbum.id)) handleSave(dailyAlbum)
      dragXRef.current = 420
      setDragX(420)
    } else {
      dragXRef.current = -420
      setDragX(-420)
    }
    window.setTimeout(() => {
      dragXRef.current = 0
      setDragX(0)
      nextDaily()
    }, 170)
  }

  async function handleLogin() {
    setLoginError(null)
    try {
      await startLogin()
    } catch (err) {
      setLoginError(describeError(err))
    }
  }

  const dailyHref = dailyAlbum
    ? dailyAlbum.spotifyUrl ??
      `https://open.spotify.com/search/${encodeURIComponent(`${dailyAlbum.title} ${dailyAlbum.artists.join(', ')}`)}`
    : '#'

  return (
    <div className="shell shell-home" ref={shellRef}>
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {canInstall && onInstall && (
            <button className="topbar-link" type="button" onClick={onInstall}>
              Pasang
            </button>
          )}
          {!loggedIn && (
            <button className="topbar-link" type="button" onClick={() => void handleLogin()}>
              Masuk
            </button>
          )}
        </div>
      </header>

      <main
        className={`main feed${stretching ? ' home-stretching' : ''}`}
        style={stretch !== 0 ? { transform: `scaleY(${1 + stretch})` } : undefined}
      >
        {isIosSafari() && <p className="ios-hint">Pasang: Bagikan → Tambah ke Layar Utama.</p>}
        {loginError && (
          <p className="notice" role="alert">
            {loginError}
          </p>
        )}
        <section className="feed-section" aria-labelledby="daily-title">
          <div className="section-head">
            <div>
              <div className="section-meta">
                <p className="eyebrow">Rolling Stone 500</p>
                <p className="section-date">{dateLabel}</p>
              </div>
              <h1 className="section-title section-title-lg" id="daily-title">
                Best Album of All Time
              </h1>
            </div>
          </div>

          {dailyLoading ? (
            <div className="daily-skeleton" aria-busy="true">
              <div className="skeleton daily-skeleton-cover" />
              <div className="skeleton daily-skeleton-line" />
              <div className="skeleton daily-skeleton-line daily-skeleton-line-short" />
              <div className="skeleton daily-skeleton-button" />
              <div className="skeleton daily-skeleton-button" />
            </div>
          ) : dailyError ? (
            <div className="notice-row" role="alert">
              <p className="notice">{dailyError}</p>
              <button className="btn btn-secondary btn-small" type="button" onClick={() => void loadDaily(dailyIndex)}>
                Coba lagi
              </button>
            </div>
          ) : dailyAlbum ? (
            <div className="daily">
              <button
                className={`daily-cover-wrap daily-cover-btn${dragging ? ' swipe-dragging' : ''}`}
                type="button"
                style={{ transform: `translateX(${dragX}px) rotate(${dragX * 0.025}deg)` }}
                onPointerDown={handleSwipeStart}
                onPointerMove={handleSwipeMove}
                onPointerUp={() => finishSwipe()}
                onPointerCancel={() => finishSwipe()}
                onClick={() => {
                  if (movedRef.current) {
                    movedRef.current = false
                    return
                  }
                  setDetailAlbum(dailyAlbum)
                }}
                aria-label={`Lihat detail ${dailyAlbum.title} oleh ${dailyAlbum.artists.join(', ')}`}
              >
                {dailyAlbum.coverUrl ? (
                  <img
                    className="daily-cover"
                    src={dailyAlbum.coverUrl}
                    alt={`Sampul ${dailyAlbum.title} oleh ${dailyAlbum.artists.join(', ')}`}
                    width={480}
                    height={480}
                    draggable={false}
                  />
                ) : (
                  <div className="daily-cover daily-cover-empty" aria-hidden="true" />
                )}
                <span className="swipe-badge swipe-badge-save" style={{ opacity: Math.max(0, Math.min(1, dragX / 80)) }} aria-hidden="true">
                  Simpan
                </span>
                <span className="swipe-badge swipe-badge-skip" style={{ opacity: Math.max(0, Math.min(1, -dragX / 80)) }} aria-hidden="true">
                  Lewati
                </span>
              </button>
              <div className="daily-body">
                <h2 className="daily-title">{dailyAlbum.title}</h2>
                <p className="daily-artist">{dailyAlbum.artists.join(', ')}</p>
                <p className="daily-meta">
                  {[dailyAlbum.year, dailyAlbum.kind === 'ep' ? 'EP' : 'Album', dailyAlbum.genre].filter(Boolean).join(' · ')}
                </p>
                <div className="daily-actions">
                  <a
                    className="btn btn-primary daily-primary"
                    href={dailyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Buka Spotify
                    <IconArrowUpRight size={16} />
                  </a>
                  <div className="daily-tools">
                    <button
                      className={`tool-btn${savedIds.has(dailyAlbum.id) ? ' tool-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleSave(dailyAlbum)}
                      aria-pressed={savedIds.has(dailyAlbum.id)}
                      aria-label={savedIds.has(dailyAlbum.id) ? `Hapus ${dailyAlbum.title} dari koleksi` : `Simpan ${dailyAlbum.title}`}
                    >
                      <IconBookmark size={16} filled={savedIds.has(dailyAlbum.id)} />
                      <span>{savedIds.has(dailyAlbum.id) ? 'Tersimpan' : 'Simpan'}</span>
                    </button>
                    <button className="tool-btn" type="button" onClick={nextDaily}>
                      <IconArrowRight size={16} />
                      <span>Selanjutnya</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>

      </main>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          saved={savedIds.has(detailAlbum.id)}
          onClose={() => setDetailAlbum(null)}
          onSave={() => handleSave(detailAlbum)}
        />
      )}
    </div>
  )
}
