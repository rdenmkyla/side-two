import { useCallback, useEffect, useMemo, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { Brand, BrandMark } from './components/Brand'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ToastHost } from './components/ToastHost'
import type { AlbumAction } from './components/AlbumActions'
import { formatToday } from './lib/format'
import { loadLibrary, type LibraryAlbum, type LibraryData } from './lib/library'
import {
  emptyProfile,
  readProfile,
  saveProfile,
  type Profile,
} from './lib/recommend'
import { migrateLegacy } from './lib/storage'
import { haptic, showToast } from './lib/toast'
import { AlbumPage } from './pages/AlbumPage'
import { BestPage } from './pages/BestPage'
import { ForYouPage } from './pages/ForYouPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { YouPage } from './pages/YouPage'

type ConfirmState = {
  title: string
  message?: string
  confirmLabel?: string
  tone?: 'default' | 'danger'
  onConfirm: () => void
}

const LEGACY: Record<string, string> = {
  '/terbaik': '/best',
  '/kamu': '/you',
}

const TAB_PATHS: Record<Tab, string> = {
  'for-you': '/',
  best: '/best',
  you: '/you',
}

const PAGE_TITLES: Record<Tab, string> = {
  'for-you': 'For You - Side Two',
  best: 'Best Albums - Side Two',
  you: 'You - Side Two',
}

function normalizePath(raw: string, replace = false): string {
  let path = raw || '/'
  if (LEGACY[path]) path = LEGACY[path]
  const valid = path === '/' || path === '/best' || path === '/you' || path.startsWith('/album/')
  if (!valid) path = '/'
  if (replace && path !== raw) window.history.replaceState({}, '', path)
  return path
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname, true))
  const [date] = useState(() => new Date())
  const [library, setLibrary] = useState<LibraryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [profile, setProfile] = useState<Profile>(() => readProfile())
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    migrateLegacy()
  }, [])

  useEffect(() => {
    saveProfile(profile)
  }, [profile])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      await Promise.resolve()
      if (cancelled) return
      setLoading(true)
      setError(null)
      try {
        const [data] = await Promise.all([
          loadLibrary(),
          new Promise((resolve) => window.setTimeout(resolve, 420)),
        ])
        if (cancelled) return
        setLibrary(data)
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
  }, [retryTick])

  useEffect(() => {
    const handlePop = () => {
      setPath(normalizePath(window.location.pathname, true))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', handlePop)
    return () => window.removeEventListener('popstate', handlePop)
  }, [])

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true)
      showToast('Back online')
    }
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const hadController = Boolean(navigator.serviceWorker.controller)
    let cancelled = false
    let registration: ServiceWorkerRegistration | null = null

    const showUpdate = () => setUpdateReady(true)
    const handleControllerChange = () => {
      if (hadController) showUpdate()
    }
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

    navigator.serviceWorker.ready
      .then((reg) => {
        if (cancelled) return
        registration = reg
        if (reg.waiting) showUpdate()
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing
          if (!worker) return
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate()
          })
        })
        return reg.update().catch(() => undefined)
      })
      .catch(() => undefined)

    const checkForUpdate = () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => undefined)
    }
    const interval = window.setInterval(checkForUpdate, 30 * 60 * 1000)
    document.addEventListener('visibilitychange', checkForUpdate)
    window.addEventListener('focus', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
      document.removeEventListener('visibilitychange', checkForUpdate)
      window.removeEventListener('focus', checkForUpdate)
      window.removeEventListener('online', checkForUpdate)
    }
  }, [])

  const albumId = path.startsWith('/album/') ? decodeURIComponent(path.slice('/album/'.length)) : null
  const activeTab: Tab = path === '/best' ? 'best' : path === '/you' ? 'you' : 'for-you'
  const activeAlbum = useMemo(
    () => (albumId && library ? library.byId.get(albumId) : undefined),
    [albumId, library],
  )
  const likedSet = useMemo(() => new Set(profile.liked), [profile.liked])
  const queueSet = useMemo(() => new Set(profile.queue), [profile.queue])
  const collectionSet = useMemo(() => new Set(profile.collection), [profile.collection])

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#0d1728')
    if (path.startsWith('/album/')) document.title = activeAlbum ? `${activeAlbum.title} - Side Two` : 'Album - Side Two'
    else document.title = PAGE_TITLES[activeTab]
  }, [path, activeTab, activeAlbum])

  const navigate = useCallback(
    (nextPath: string) => {
      const next = normalizePath(nextPath)
      if (next === path) return
      haptic(6)
      window.history.pushState({ sideTwoFrom: path }, '', next)
      setPath(next)
      window.scrollTo({ top: 0 })
    },
    [path],
  )

  const goBack = useCallback(() => {
    const state = window.history.state as { sideTwoFrom?: string } | null
    if (state?.sideTwoFrom) {
      window.history.back()
    } else {
      window.history.replaceState({}, '', '/')
      setPath('/')
      window.scrollTo({ top: 0 })
    }
  }, [])

  function openAlbum(album: LibraryAlbum) {
    navigate(`/album/${encodeURIComponent(album.id)}`)
  }

  function applyAction(album: LibraryAlbum, action: AlbumAction) {
    setProfile((previous) => {
      if (action === 'like') {
        const active = previous.liked.includes(album.id)
        return {
          ...previous,
          liked: active ? previous.liked.filter((id) => id !== album.id) : [...previous.liked, album.id],
          disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
          skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
        }
      }
      if (action === 'queue') {
        const active = previous.queue.includes(album.id)
        return {
          ...previous,
          queue: active ? previous.queue.filter((id) => id !== album.id) : [...previous.queue, album.id],
          disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
          skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
        }
      }
      const active = previous.collection.includes(album.id)
      return {
        ...previous,
        collection: active ? previous.collection.filter((id) => id !== album.id) : [...previous.collection, album.id],
        queue: active ? previous.queue : previous.queue.filter((id) => id !== album.id),
        disliked: active ? previous.disliked : previous.disliked.filter((id) => id !== album.id),
        skipped: active ? previous.skipped : previous.skipped.filter((id) => id !== album.id),
      }
    })
  }

  function requestAlbumAction(album: LibraryAlbum, action: AlbumAction) {
    haptic(6)
    const active =
      action === 'like' ? likedSet.has(album.id) : action === 'queue' ? queueSet.has(album.id) : collectionSet.has(album.id)
    const noun = action === 'like' ? 'Liked' : action === 'queue' ? 'Queue' : 'Collection'
    const title = active
      ? `Remove from ${noun}?`
      : action === 'like'
        ? 'Like This Album?'
        : action === 'queue'
          ? 'Add to Queue?'
          : 'Add to Collection?'
    const message = active
      ? `"${album.title}" by ${album.artist} will be removed from ${noun.toLowerCase()}.`
      : action === 'collection'
        ? `Mark "${album.title}" by ${album.artist} as listened and add it to your collection?`
        : action === 'queue'
          ? `Add "${album.title}" by ${album.artist} to your queue to listen later?`
          : `Add "${album.title}" by ${album.artist} to your liked albums for better recommendations?`
    setConfirm({
      title,
      message,
      confirmLabel: 'Confirm',
      tone: active ? 'danger' : 'default',
      onConfirm: () => {
        setConfirm(null)
        applyAction(album, action)
        haptic(6)
        showToast(`${active ? 'Removed from' : 'Added to'} ${noun}`)
      },
    })
  }

  function requestReset() {
    haptic(6)
    setConfirm({
      title: 'Reset Taste and History?',
      message: 'This will clear your selected genres, liked albums, queue, and collection.',
      confirmLabel: 'Reset',
      tone: 'danger',
      onConfirm: () => {
        setConfirm(null)
        setProfile(emptyProfile())
        if (path !== '/') navigate('/')
        haptic(6)
        showToast('Profile reset')
      },
    })
  }

  function finishOnboarding(genres: string[], target: string) {
    haptic(6)
    setProfile((previous) => ({ ...previous, genres, onboarded: true }))
    navigate(target)
  }

  function updateGenres(genres: string[]) {
    haptic(6)
    setProfile((previous) => ({ ...previous, genres }))
    showToast('Genres updated')
  }

  const handleUpdate = useCallback(() => {
    const reload = () => window.location.reload()
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      reload()
      return
    }
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        const waiting = reg?.waiting
        if (!waiting) {
          reload()
          return
        }
        let done = false
        const finish = () => {
          if (done) return
          done = true
          reload()
        }
        navigator.serviceWorker.addEventListener('controllerchange', finish, { once: true })
        waiting.postMessage({ type: 'SKIP_WAITING' })
        window.setTimeout(finish, 1200)
      })
      .catch(reload)
  }, [])

  const confirmDialog = confirm ? (
    <ConfirmDialog
      title={confirm.title}
      message={confirm.message}
      confirmLabel={confirm.confirmLabel}
      tone={confirm.tone}
      onConfirm={confirm.onConfirm}
      onCancel={() => setConfirm(null)}
    />
  ) : null

  let content: React.ReactNode

  if (loading) {
    content = (
      <div className="boot-screen" role="status" aria-label="Loading Side Two">
        <div className="boot-mark">
          <BrandMark />
        </div>
        <div className="boot-wordmark">Side Two</div>
        <p className="boot-tagline">Curating your next listen</p>
        <div className="boot-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    )
  } else if (error || !library) {
    content = (
      <div className="shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <div className="empty" role="alert">
            <h1 className="empty-title">Unable to Load Catalog</h1>
            <p className="empty-text">{error ?? 'The catalog could not be loaded.'}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRetryTick((value) => value + 1)}>
              Try Again
            </button>
          </div>
        </main>
      </div>
    )
  } else if (albumId) {
    content = activeAlbum ? (
      <AlbumPage
        album={activeAlbum}
        liked={likedSet.has(activeAlbum.id)}
        queued={queueSet.has(activeAlbum.id)}
        collected={collectionSet.has(activeAlbum.id)}
        onAction={(action) => requestAlbumAction(activeAlbum, action)}
        onBack={goBack}
      />
    ) : (
      <div className="shell">
        <header className="topbar">
          <button className="icon-btn" type="button" onClick={goBack} aria-label="Back">
            <span aria-hidden="true">&larr;</span>
          </button>
          <Brand />
        </header>
        <main className="main">
          <div className="empty">
            <h1 className="empty-title">Album Not Found</h1>
            <p className="empty-text">This album is no longer available in the catalog.</p>
            <button className="btn btn-primary" type="button" onClick={goBack}>
              Go Back
            </button>
          </div>
        </main>
      </div>
    )
  } else if (!profile.onboarded) {
    content = (
      <div className="shell onboarding-shell">
        <header className="topbar">
          <Brand />
        </header>
        <main className="main">
          <OnboardingPage
            library={library}
            onConfirm={(genres) => finishOnboarding(genres, '/')}
            onSkip={() => finishOnboarding([], '/best')}
          />
        </main>
      </div>
    )
  } else {
    content = (
      <div className="shell">
        <header className="topbar">
          <Brand />
          <span className="today-date">{formatToday(date)}</span>
        </header>
        <main className="main">
          {activeTab === 'for-you' && (
            <ForYouPage
              library={library}
              profile={profile}
              date={date}
              onOpenAlbum={openAlbum}
              onAction={requestAlbumAction}
            />
          )}
          {activeTab === 'best' && (
            <BestPage library={library} profile={profile} date={date} onOpenAlbum={openAlbum} />
          )}
          {activeTab === 'you' && (
            <YouPage
              library={library}
              profile={profile}
              onUpdateGenres={updateGenres}
              onAction={requestAlbumAction}
              onRequestReset={requestReset}
              onOpenAlbum={openAlbum}
            />
          )}
        </main>
        <BottomNav active={activeTab} onNavigate={(tab) => navigate(TAB_PATHS[tab])} />
      </div>
    )
  }

  return (
    <div className="app-shell" data-page={path}>
      {updateReady && (
        <div className="update-banner" role="status">
          <span>A new version is available</span>
          <button type="button" onClick={() => void handleUpdate()}>
            Reload
          </button>
        </div>
      )}
      {!online && (
        <div className="offline-banner" role="status">
          You are offline. Saved catalog data is still available.
        </div>
      )}
      {content}
      <ToastHost />
      {confirmDialog}
    </div>
  )
}