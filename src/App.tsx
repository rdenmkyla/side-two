import { useCallback, useEffect, useState } from 'react'
import { Navbar } from './components/Navbar'
import { ToastHost } from './components/ToastHost'
import { migrateLegacy } from './lib/storage'
import { haptic, showToast } from './lib/toast'
import { CollectionPage } from './pages/CollectionPage'
import { ExplorePage } from './pages/ExplorePage'
import { HomePage } from './pages/HomePage'

type Page = 'home' | 'explore' | 'collection'

const PAGE_TITLES: Record<Page, string> = {
  home: 'Beranda — Side Two',
  explore: 'Cari — Side Two',
  collection: 'Koleksi — Side Two',
}

const REDIRECT_HOME_PATHS = new Set(['/rekomendasi', '/dengaran', '/callback'])

function normalizedPath(path: string): string {
  if (REDIRECT_HOME_PATHS.has(path)) return '/'
  if (path === '/explore') return '/jelajah'
  return path
}

function pageFromPath(path: string): Page {
  const clean = normalizedPath(path)
  if (clean === '/jelajah') return 'explore'
  if (clean === '/koleksi') return 'collection'
  return 'home'
}

function pathForPage(page: Page): string {
  if (page === 'explore') return '/jelajah'
  if (page === 'collection') return '/koleksi'
  return '/'
}

export default function App() {
  const [path, setPath] = useState(() => {
    const clean = normalizedPath(window.location.pathname)
    if (clean !== window.location.pathname) window.history.replaceState({}, '', clean)
    return clean
  })
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)
  const [navReset, setNavReset] = useState(0)

  useEffect(() => {
    migrateLegacy()
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      const clean = normalizedPath(window.location.pathname)
      if (clean !== window.location.pathname) window.history.replaceState({}, '', clean)
      setPath(clean)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true)
      showToast('Kembali online')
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

  const active = pageFromPath(path)

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#f7f5f0')
    document.title = PAGE_TITLES[active]
  }, [active])

  const navigate = useCallback((page: Page) => {
    const next = pathForPage(page)
    window.history.pushState({}, '', next)
    setPath(next)
    setNavReset((value) => value + 1)
    window.scrollTo({ top: 0 })
    haptic(6)
  }, [])

  return (
    <div className="app-shell" data-page={active}>
      {updateReady && (
        <div className="update-banner" role="status">
          <span>Versi baru tersedia</span>
          <button type="button" onClick={() => void handleUpdate()}>
            Muat ulang
          </button>
        </div>
      )}
      {!online && (
        <div className="offline-banner" role="status">
          Kamu sedang offline.
        </div>
      )}
      {active === 'home' && <HomePage key={`home-${navReset}`} />}
      {active === 'explore' && <ExplorePage key={`explore-${navReset}`} />}
      {active === 'collection' && (
        <CollectionPage key={`collection-${navReset}`} onBack={() => navigate('home')} onExplore={() => navigate('explore')} />
      )}
      <Navbar page={active} onNavigate={navigate} />
      <ToastHost />
    </div>
  )
}
