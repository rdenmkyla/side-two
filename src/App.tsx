import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BootScreen } from './components/BootScreen'
import { BottomNav, type Route } from './components/BottomNav'
import { Brand } from './components/Brand'
import { GenreSheet } from './components/GenreSheet'
import { IconArrowUpRight, IconClose, IconFilter, IconHistory, IconReload } from './components/Icons'
import { CoverArt } from './components/CoverArt'
import { Sheet } from './components/Sheet'
import { UndoToast } from './components/UndoToast'
import {
  dateKeyLocal,
  directSpotifyUrl,
  filterAlbumsByGenres,
  loadAlbumPool,
  metaLine,
  spotifyUrlFor,
  studioOnly as studioOnlyAlbums,
  type Album,
} from './lib/albums'
import {
  addAlbumTo,
  chooseDailyAlbum,
  emptyReasonFor,
  genresKey,
  inListened,
  hydrateCollectionWithPool,
  inWant,
  mergeCollection,
  moveAlbumTo,
  parseImport,
  pickBalancedFromAvailable,
  pickNextUnlistened,
  readCollection,
  readGenreFilter,
  readOpenHistory,
  readStudioOnly,
  removeFromCollection,
  serializeCollection,
  setLastGenre,
  setLastPickId,
  toggleWant,
  writeCollection,
  writeGenreFilter,
  writeOpenHistory,
  writeStudioOnly,
  addOpenHistory,
  type CollectionState,
  type CollectionTarget,
} from './lib/collection'
import { CollectionPage } from './pages/CollectionPage'
import { TodayPage } from './pages/TodayPage'

type ToastState = { id: number; message: string; undo?: () => void }

const EMPTY_COLLECTION: CollectionState = { version: 1, want: [], listened: [] }

function normalizePath(raw: string, replace = false): string {
  const clean = raw.replace(/\/+$/, '') || '/'
  const path = clean === '/collection' ? '/collection' : '/'
  if (replace && path !== raw) window.history.replaceState({}, '', path)
  return path
}

export default function App() {
  const [date, setDate] = useState(() => new Date())
  const [path, setPath] = useState(() => normalizePath(window.location.pathname, true))
  const [pool, setPool] = useState<Album[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [collection, setCollection] = useState<CollectionState>(EMPTY_COLLECTION)
  const [selectedGenres, setSelectedGenres] = useState<string[]>(() => readGenreFilter())
  const [studioOnly, setStudioOnly] = useState<boolean>(() => readStudioOnly())
  const [openHistory, setOpenHistory] = useState<Album[]>(() => readOpenHistory())
  const [historySheetOpen, setHistorySheetOpen] = useState(false)
  const [history, setHistory] = useState<Album[]>([])
  const [index, setIndex] = useState(0)
  const [emptyReason, setEmptyReason] = useState<'no-match' | 'all-listened' | null>(null)
  const [genreSheetOpen, setGenreSheetOpen] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)
  const [updateDismissed, setUpdateDismissed] = useState(false)
  const [bootPhase, setBootPhase] = useState<'showing' | 'leaving' | 'done'>('showing')
  const [confirmListened, setConfirmListened] = useState<{
    title: string
    message: string
    confirmLabel: string
    danger: boolean
  } | null>(null)
  const pathRef = useRef(path)
  const toastIdRef = useRef(0)
  const bootStartRef = useRef(0)

  useEffect(() => {
    pathRef.current = path
  }, [path])

  useEffect(() => {
    const handlePop = () => {
      const next = normalizePath(window.location.pathname, true)
      if (pathRef.current === next) return
      pathRef.current = next
      setPath(next)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', handlePop)
    return () => window.removeEventListener('popstate', handlePop)
  }, [])

  useEffect(() => {
    const syncDate = () => {
      setDate((previous) => (dateKeyLocal(previous) === dateKeyLocal(new Date()) ? previous : new Date()))
    }
    const timer = window.setInterval(syncDate, 60_000)
    document.addEventListener('visibilitychange', syncDate)
    window.addEventListener('focus', syncDate)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', syncDate)
      window.removeEventListener('focus', syncDate)
    }
  }, [])

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const handleUpdate = () => setUpdateReady(true)
    window.addEventListener('side-two:update-ready', handleUpdate)
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (registration?.waiting) setUpdateReady(true)
      })
      .catch(() => {})
    return () => window.removeEventListener('side-two:update-ready', handleUpdate)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), toast.undo ? 6500 : 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    bootStartRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (loading) return
    const elapsed = Date.now() - bootStartRef.current
    const wait = Math.max(0, 520 - elapsed)
    const leaveTimer = window.setTimeout(() => {
      setBootPhase((phase) => (phase === 'done' ? phase : 'leaving'))
    }, wait)
    const doneTimer = window.setTimeout(() => setBootPhase('done'), wait + 320)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(doneTimer)
    }
  }, [loading])

  useEffect(() => {
    const route: Route = path === '/collection' ? 'collection' : 'today'
    document.title = `${route === 'collection' ? 'Collection' : 'For You'} - Side Two`
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#f7f5f0')
    const lock = route === 'today'
    document.documentElement.classList.toggle('no-scroll', lock)
    document.body.classList.toggle('no-scroll', lock)
  }, [path])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const albums = await loadAlbumPool()
        if (cancelled) return
        const genres = readGenreFilter()
        const state = readCollection(albums)
        const studio = readStudioOnly()
        const recommendations = studio ? studioOnlyAlbums(albums) : albums
        const daily = chooseDailyAlbum(recommendations, genres, state)
        if (cancelled) return
        setPool(albums)
        setCollection(state)
        setSelectedGenres(genres)
        setHistory(daily.album ? [daily.album] : [])
        setIndex(0)
        setEmptyReason(emptyReasonFor(daily))
      } catch {
        if (cancelled) return
        setError('Could not load the catalog. Check your connection and try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [retryTick, date])

  const allGenres = useMemo(() => {
    if (!pool) return []
    const set = new Set<string>()
    for (const album of pool) for (const genre of album.genres) set.add(genre)
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [pool])

  const recommendations = useMemo(() => {
    if (!pool) return []
    return studioOnly ? studioOnlyAlbums(pool) : pool
  }, [pool, studioOnly])

  const genreOptions = useMemo(() => {
    const set = new Set<string>(selectedGenres)
    for (const album of recommendations) for (const genre of album.genres) set.add(genre)
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [selectedGenres, recommendations])

  const commitCollection = useCallback((next: CollectionState) => {
    setCollection(next)
    writeCollection(next)
  }, [])

  const showToast = useCallback((message: string, undo?: () => void) => {
    toastIdRef.current += 1
    setToast({ id: toastIdRef.current, message, undo })
  }, [])

  const currentAlbum = history[index] ?? null
  const saved = currentAlbum ? inWant(collection, currentAlbum) : false
  const listened = currentAlbum ? inListened(collection, currentAlbum) : false
  const canPrevious = index > 0

  const unlistenedForFilter = useMemo(() => {
    return filterAlbumsByGenres(recommendations, selectedGenres).filter((album) => !inListened(collection, album))
  }, [recommendations, selectedGenres, collection])

  const canShuffle = Boolean(
    currentAlbum && unlistenedForFilter.some((album) => album.id !== currentAlbum.id),
  )

  useEffect(() => {
    if (!pool || !currentAlbum) return
    setLastPickId(selectedGenres, currentAlbum.id)
    setLastGenre(selectedGenres, currentAlbum.genres[0] ?? null)
  }, [pool, currentAlbum, selectedGenres])

  const navigate = useCallback(
    (route: Route) => {
      const next = route === 'collection' ? '/collection' : '/'
      if (next === path) return
      window.history.pushState({}, '', next)
      pathRef.current = next
      if (route === 'collection') {
        document.documentElement.classList.remove('no-scroll')
        document.body.classList.remove('no-scroll')
      }
      setPath(next)
      window.scrollTo({ top: 0 })
      if (route === 'today' && recommendations.length > 0 && (!currentAlbum || inListened(collection, currentAlbum))) {
        const nextDaily = chooseDailyAlbum(recommendations, selectedGenres, collection)
        setHistory(nextDaily.album ? [nextDaily.album] : [])
        setIndex(0)
        setEmptyReason(emptyReasonFor(nextDaily))
      }
    },
    [path, recommendations, currentAlbum, collection, selectedGenres],
  )

  function applyGenres(genres: string[]) {
    const clean = [...new Set(genres.filter((genre) => genreOptions.includes(genre)))]
    const sameFilter = genresKey(clean) === genresKey(selectedGenres)
    setSelectedGenres(clean)
    writeGenreFilter(clean)
    setGenreSheetOpen(false)
    if (recommendations.length === 0) return
    if (
      sameFilter &&
      currentAlbum &&
      !inListened(collection, currentAlbum) &&
      filterAlbumsByGenres(recommendations, clean).some((album) => album.id === currentAlbum.id)
    ) {
      return
    }
    const result = chooseDailyAlbum(recommendations, clean, collection)
    setHistory(result.album ? [result.album] : [])
    setIndex(0)
    setEmptyReason(emptyReasonFor(result))
  }

  function handleShuffle() {
    if (!pool || !currentAlbum) return
    const available = unlistenedForFilter.filter((album) => album.id !== currentAlbum.id)
    if (available.length === 0) return
    const next = pickBalancedFromAvailable(
      available,
      selectedGenres,
      currentAlbum.id,
      currentAlbum.genres[0] ?? null,
    )
    if (!next) return
    setHistory((previous) => [...previous.slice(0, index + 1), next])
    setIndex(index + 1)
  }

  function handlePrevious() {
    if (index > 0) setIndex(index - 1)
  }

  function handleStudioOnlyToggle() {
    const next = !studioOnly
    setStudioOnly(next)
    writeStudioOnly(next)
    if (!pool) return
    const nextPool = next ? studioOnlyAlbums(pool) : pool
    const allowedHistory = history.filter((album) => nextPool.some((item) => item.id === album.id))
    const currentIndex = currentAlbum
      ? allowedHistory.findIndex((album) => album.id === currentAlbum.id)
      : -1
    if (currentAlbum && currentIndex >= 0 && !inListened(collection, currentAlbum)) {
      setHistory(allowedHistory)
      setIndex(currentIndex)
      setEmptyReason(null)
      return
    }
    const result = chooseDailyAlbum(nextPool, selectedGenres, collection)
    setHistory(result.album ? [result.album] : [])
    setIndex(0)
    setEmptyReason(emptyReasonFor(result))
  }

  function handleSpotifyOpen(album: Album) {
    const next = addOpenHistory(album, openHistory)
    setOpenHistory(next)
  }

  function handleSave() {
    if (!currentAlbum) return
    const previous = collection
    if (inListened(previous, currentAlbum)) {
      showToast('Already in Listened')
      return
    }
    const wasSaved = inWant(previous, currentAlbum)
    const next = toggleWant(previous, currentAlbum)
    commitCollection(next)
    showToast(wasSaved ? 'Removed from Want to listen' : 'Added to Want to listen', () => commitCollection(previous))
  }

  function requestListened() {
    if (!currentAlbum) return
    const album = currentAlbum
    const already = inListened(collection, album)
    setConfirmListened({
      title: already ? 'Remove from Listened?' : 'Mark as listened?',
      message: already
        ? `Remove "${album.title}" from Listened?`
        : `Add "${album.title}" to Listened and move to the next album?`,
      confirmLabel: already ? 'Remove' : 'Listened',
      danger: already,
    })
  }

  function handleListened() {
    if (!pool || !currentAlbum) return
    const current = currentAlbum
    const previousCollection = collection
    const previousHistory = history
    const previousIndex = index
    const previousEmpty = emptyReason

    if (inListened(previousCollection, current)) {
      const next = removeFromCollection(previousCollection, current)
      commitCollection(next)
      showToast('Removed from Listened', () => commitCollection(previousCollection))
      return
    }

    const nextCollection = moveAlbumTo(previousCollection, current, 'listened')
    commitCollection(nextCollection)
    const nextAlbum = pickNextUnlistened(recommendations, selectedGenres, nextCollection, current.id)

    if (nextAlbum) {
      setHistory(previousHistory.slice(0, previousIndex + 1).concat(nextAlbum))
      setIndex(previousIndex + 1)
      setEmptyReason(null)
    } else {
      setHistory([])
      setIndex(0)
      setEmptyReason('all-listened')
    }

    showToast('Added to Listened', () => {
      commitCollection(previousCollection)
      setHistory(previousHistory)
      setIndex(previousIndex)
      setEmptyReason(previousEmpty)
    })
  }

  function handleAddAlbum(album: Album, target: CollectionTarget): 'added' | 'exists' {
    const previous = collection
    const hydrated =
      pool && !directSpotifyUrl(album.spotifyUrl)
        ? hydrateCollectionWithPool({ version: 1, want: [album], listened: [] }, pool).state.want[0] ?? album
        : album
    const { state: next, status } = addAlbumTo(previous, hydrated, target)
    if (status === 'exists') {
      showToast('Album is already in your collection')
      return 'exists'
    }
    commitCollection(next)
    showToast(`Added to ${target === 'want' ? 'Want to listen' : 'Listened'}`, () => commitCollection(previous))
    return 'added'
  }

  function handleMoveAlbum(album: Album, from: CollectionTarget) {
    const to: CollectionTarget = from === 'want' ? 'listened' : 'want'
    const previous = collection
    const next = moveAlbumTo(previous, album, to)
    commitCollection(next)
    showToast(`Moved to ${to === 'want' ? 'Want to listen' : 'Listened'}`, () => commitCollection(previous))
  }

  function handleRemoveAlbum(album: Album, from: CollectionTarget) {
    const previous = collection
    const next = removeFromCollection(previous, album)
    commitCollection(next)
    showToast(`Removed from ${from === 'want' ? 'Want to listen' : 'Listened'}`, () => commitCollection(previous))
  }

  async function applyUpdate() {
    let worker: ServiceWorker | null = null
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.getRegistration()
        worker = registration?.waiting ?? null
      } catch {
        worker = null
      }
    }
    if (worker && 'serviceWorker' in navigator) {
      let reloaded = false
      const reload = () => {
        if (reloaded) return
        reloaded = true
        window.location.reload()
      }
      navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
      worker.postMessage({ type: 'SKIP_WAITING' })
      window.setTimeout(reload, 900)
    } else {
      window.location.reload()
    }
  }

  function handleExport() {
    try {
      const blob = new Blob([serializeCollection(collection)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `side-two-collection-${dateKeyLocal(date)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast('Collection exported')
    } catch {
      showToast('Could not export collection')
    }
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text()
      const parsed = parseImport(text)
      if (!parsed.ok) {
        showToast(parsed.error)
        return
      }
      const previous = collection
      const merged = mergeCollection(previous, parsed.state)
      const hydrated = pool ? hydrateCollectionWithPool(merged.state, pool).state : merged.state
      if (merged.added > 0) commitCollection(hydrated)
      showToast(
        `Imported ${merged.added} album${merged.added === 1 ? '' : 's'}${merged.skipped > 0 ? `, ${merged.skipped} skipped` : ''}`,
        merged.added > 0 ? () => commitCollection(previous) : undefined,
      )
    } catch {
      showToast('Could not read the file')
    }
  }

  const route: Route = path === '/collection' ? 'collection' : 'today'
  const genreCount = selectedGenres.length
  const filterActive = genreCount > 0

  let mainContent: React.ReactNode
  if (loading) {
    mainContent =
      route === 'today' ? (
        <section className="today today-skeleton" aria-busy="true" aria-label="Loading today's album">
          <div className="cover-stage" aria-hidden="true">
            <div className="skeleton cover-skeleton" />
          </div>
          <div className="skeleton line-title" />
          <div className="skeleton line-artist" />
          <div className="skeleton line-meta" />
          <div className="skeleton button-skeleton" />
          <div className="skeleton secondary-skeleton" />
        </section>
      ) : (
        <div className="collection-skeleton" aria-busy="true" aria-label="Loading collection">
          {[0, 1, 2, 3].map((item) => (
            <div className="skeleton collection-row-skeleton" key={item} />
          ))}
        </div>
      )
  } else if (error || !pool) {
    mainContent = (
      <div className="state-card" role="alert">
        <h1>Could not load the catalog</h1>
        <p>{error ?? 'The catalog is unavailable right now.'}</p>
        <button className="btn btn-primary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
          Try Again
        </button>
      </div>
    )
  } else if (route === 'today') {
    mainContent = (
      <TodayPage
        album={currentAlbum}
        emptyReason={currentAlbum ? null : emptyReason}
        filterActive={filterActive}
        canPrevious={canPrevious}
        canShuffle={canShuffle}
        saved={saved}
        listened={listened}
        onPrevious={handlePrevious}
        onShuffle={handleShuffle}
        onSave={handleSave}
        onListened={requestListened}
        onAllGenres={() => applyGenres([])}
        onGoCollection={() => navigate('collection')}
        onSpotifyOpen={handleSpotifyOpen}
      />
    )
  } else {
    mainContent = (
      <CollectionPage
        collection={collection}
        allGenres={allGenres}
        onAddAlbum={handleAddAlbum}
        onMoveAlbum={handleMoveAlbum}
        onRemoveAlbum={handleRemoveAlbum}
        onExport={handleExport}
        onImportFile={(file) => void handleImportFile(file)}
        onSpotifyOpen={handleSpotifyOpen}
      />
    )
  }

  return (
    <>
    <div className={`app-shell${online ? '' : ' is-offline'}`}>
      {!online && (
        <div className="offline-banner" role="status">
          You are offline. Your collection still works.
        </div>
      )}
      {updateReady && !updateDismissed && (
        <div className="update-banner" role="status" aria-live="polite">
          <span className="update-banner-text">
            <span>Update available</span>
          </span>
          <button className="update-reload" type="button" onClick={() => void applyUpdate()}>
            <IconReload size={15} />
            <span>Reload</span>
          </button>
          <button
            className="update-dismiss"
            type="button"
            onClick={() => setUpdateDismissed(true)}
            aria-label="Dismiss update notification"
          >
            <IconClose size={15} />
          </button>
        </div>
      )}
      <div className={`shell ${route === 'today' ? 'today-shell' : 'collection-shell'}`}>
        <header className="topbar">
          <Brand />
          {route === 'today' ? (
            <div className="topbar-tools">
              <button
                className="tool-btn genre-tool"
                type="button"
                onClick={() => setGenreSheetOpen(true)}
                disabled={!pool || loading}
              >
                <IconFilter size={16} />
                <span>Genre</span>
              </button>
              <button
                className="tool-btn icon-tool-btn history-tool"
                type="button"
                onClick={() => setHistorySheetOpen(true)}
                aria-label="History"
                title="History"
              >
                <IconHistory size={18} />
              </button>
            </div>
          ) : null}
        </header>
        <main className="main">{mainContent}</main>
      </div>

      <BottomNav active={route} onNavigate={navigate} />

      {genreSheetOpen && (
        <GenreSheet
          genres={genreOptions}
          selected={selectedGenres}
          studioOnly={studioOnly}
          onToggleStudioOnly={handleStudioOnlyToggle}
          onClose={() => setGenreSheetOpen(false)}
          onApply={applyGenres}
        />
      )}

      {historySheetOpen && (
        <Sheet
          title="Recently opened"
          onClose={() => setHistorySheetOpen(false)}
          footer={
            openHistory.length > 0 ? (
              <button
                className="btn btn-secondary menu-btn"
                type="button"
                onClick={() => {
                  setOpenHistory([])
                  writeOpenHistory([])
                }}
              >
                Clear history
              </button>
            ) : undefined
          }
        >
          {openHistory.length === 0 ? (
            <div className="sheet-state">
              <h3>No history yet</h3>
              <p>Albums you open in Spotify will show up here.</p>
            </div>
          ) : (
            <ul className="sheet-list">
              {openHistory.map((album, index) => (
                <li
                  className="sheet-row"
                  key={album.id}
                  style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
                >
                  <CoverArt src={album.coverUrl} title={album.title} className="sheet-row-cover" iconSize={20} />
                  <div className="sheet-row-info">
                    <span className="sheet-row-title">{album.title}</span>
                    <span className="sheet-row-artist">{album.artist}</span>
                    <span className="sheet-row-meta">{metaLine(album)}</span>
                  </div>
                  <a
                    className="icon-btn spotify-link"
                    href={spotifyUrlFor(album)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleSpotifyOpen(album)}
                    aria-label={`Open ${album.title} in Spotify`}
                    title="Spotify"
                  >
                    <IconArrowUpRight size={17} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}

      {confirmListened && (
        <Sheet
          title={confirmListened.title}
          onClose={() => setConfirmListened(null)}
          footer={
            <>
              <button className="btn btn-secondary" type="button" onClick={() => setConfirmListened(null)}>
                Cancel
              </button>
              <button
                className={`btn ${confirmListened.danger ? 'btn-danger' : 'btn-primary'}`}
                type="button"
                onClick={() => {
                  setConfirmListened(null)
                  handleListened()
                }}
              >
                {confirmListened.confirmLabel}
              </button>
            </>
          }
        >
          <p className="confirm-message">{confirmListened.message}</p>
        </Sheet>
      )}

      {toast && (
        <UndoToast
          key={toast.id}
          message={toast.message}
          onUndo={
            toast.undo
              ? () => {
                  const action = toast.undo
                  setToast(null)
                  action?.()
                }
              : undefined
          }
        />
      )}
    </div>
    {bootPhase !== 'done' ? <BootScreen leaving={bootPhase === 'leaving'} /> : null}
    </>
  )
}
