import { useCallback, useEffect, useState } from 'react'
import { ToastHost } from './components/ToastHost'
import { migrateLegacy } from './lib/storage'
import { haptic, showToast } from './lib/toast'
import { HomePage } from './pages/HomePage'

const LEGACY_REDIRECTS: Record<string, string> = {
  '/terbaik': '/best',
  '/kamu': '/you',
}

function normalizePath(rawPath: string, replace = false): string {
  let path = rawPath || '/'
  if (LEGACY_REDIRECTS[path]) path = LEGACY_REDIRECTS[path]
  const valid = path === '/' || path === '/best' || path === '/you' || path.startsWith('/album/')
  if (!valid) path = '/'
  if (replace && path !== rawPath) window.history.replaceState({}, '', path)
  return path
}

function titleForPath(path: string): string {
  if (path.startsWith('/album/')) return 'Album - Side Two'
  if (path === '/best') return 'Best Albums - Side Two'
  if (path === '/you') return 'You - Side Two'
  return 'For You - Side Two'
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname, true))
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    migrateLegacy()
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      setPath(normalizePath(window.location.pathname, true))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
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

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#f7f5f0')
    document.title = titleForPath(path)
  }, [path])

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
      <HomePage path={path} onNavigate={navigate} onBack={goBack} />
      <ToastHost />
    </div>
  )
}