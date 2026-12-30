import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlbumDetail } from '../components/AlbumDetail'
import { Brand } from '../components/Brand'
import { IconArrowUpRight, IconBookmark, IconCheck } from '../components/Icons'
import { CURATED_ALBUMS } from '../data/curated'
import { lookupAlbum } from '../lib/deezer'
import { deezerToCatalog, matchToSpotify, withSearchLink, type CatalogAlbum } from '../lib/catalog'
import { AuthError, hasStoredSession, startLogin } from '../lib/spotifyAuth'
import { haptic, showToast } from '../lib/toast'
import {
  forgetSavedAlbum,
  readLibrary,
  readSavedItems,
  rememberSavedAlbum,
  toggleHeard,
  toggleSaved,
  type LibraryState,
} from '../lib/storage'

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

type HomeProps = {
  onOpenListening: () => void
  canInstall?: boolean
  onInstall?: () => void
}

export function HomePage({ onOpenListening, canInstall = false, onInstall }: HomeProps) {
  const [loggedIn] = useState(() => hasStoredSession())
  const [library, setLibrary] = useState<LibraryState>(() => readLibrary())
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

  const dateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
    } catch {
      return ''
    }
  }, [])

  const refreshLibrary = useCallback(() => {
    setLibrary(readLibrary())
    setSavedItems(readSavedItems())
  }, [])

  const loadDaily = useCallback(async (index: number) => {
    setDailyLoading(true)
    setDailyError(null)
    const curated = CURATED_ALBUMS[index]
    try {
      const found = await lookupAlbum(curated.title, curated.artist)
      const matched = await matchToSpotify(found)
      setDailyAlbum(matched ?? withSearchLink(deezerToCatalog(found)))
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
  const heardSet = useMemo(() => new Set(library.heard), [library.heard])

  function handleSave(album: CatalogAlbum) {
    const wasSaved = savedIds.has(album.id)
    toggleSaved(album.id)
    if (wasSaved) forgetSavedAlbum(album.id)
    else rememberSavedAlbum(album)
    refreshLibrary()
    haptic(8)
    showToast(wasSaved ? 'Dihapus dari koleksi' : 'Disimpan ke koleksi')
  }

  function handleHeard(album: CatalogAlbum) {
    const wasHeard = heardSet.has(album.id)
    toggleHeard(album.id)
    refreshLibrary()
    haptic(8)
    showToast(wasHeard ? 'Ditandai belum didengar' : 'Ditandai sudah didengar')
  }

  function openAlbum(album: CatalogAlbum) {
    if (!heardSet.has(album.id)) {
      toggleHeard(album.id)
      refreshLibrary()
    }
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
      if (!heardSet.has(dailyAlbum.id)) handleHeard(dailyAlbum)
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

  return (
    <div className="shell">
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

      <main className="main feed">
        {loginError && (
          <p className="notice" role="alert">
            {loginError}
          </p>
        )}
        <section className="feed-section" aria-labelledby="daily-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Rolling Stone 500</p>
              <h1 className="section-title section-title-lg" id="daily-title">
                Best Album of All Time
              </h1>
            </div>
            <p className="section-date">{dateLabel}</p>
          </div>

          {dailyLoading ? (
            <div className="daily-skeleton" aria-busy="true">
              <div className="skeleton daily-skeleton-cover" />
              <div className="skeleton daily-skeleton-line" />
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
                    href={dailyAlbum.spotifyUrl ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => openAlbum(dailyAlbum)}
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
                    <button
                      className={`tool-btn${heardSet.has(dailyAlbum.id) ? ' tool-btn-active' : ''}`}
                      type="button"
                      onClick={() => handleHeard(dailyAlbum)}
                      aria-pressed={heardSet.has(dailyAlbum.id)}
                      aria-label={heardSet.has(dailyAlbum.id) ? `${dailyAlbum.title} sudah didengar` : `Tandai ${dailyAlbum.title} sudah didengar`}
                    >
                      <IconCheck size={16} />
                      <span>{heardSet.has(dailyAlbum.id) ? 'Didengar' : 'Tandai didengar'}</span>
                    </button>
                  </div>
                </div>
                <button className="btn btn-secondary daily-next" type="button" onClick={nextDaily}>
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <section className="feed-section" aria-labelledby="listening-link-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">Dari Spotify</p>
              <h2 className="section-title" id="listening-link-title">
                Histori
              </h2>
            </div>
          </div>
          <button className="explore-link" type="button" onClick={onOpenListening}>
            <span>
              <strong>Rekomendasi</strong>
              <br />
              Dari artis yang kamu dengarkan.
            </span>
            <IconArrowUpRight size={18} />
          </button>
        </section>
      </main>

      {detailAlbum && (
        <AlbumDetail
          album={detailAlbum}
          saved={savedIds.has(detailAlbum.id)}
          heard={heardSet.has(detailAlbum.id)}
          onClose={() => setDetailAlbum(null)}
          onSave={() => handleSave(detailAlbum)}
          onHeard={() => handleHeard(detailAlbum)}
          onOpen={() => openAlbum(detailAlbum)}
        />
      )}
    </div>
  )
}
