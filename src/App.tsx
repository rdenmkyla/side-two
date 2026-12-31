import { useCallback, useEffect, useState } from 'react'
import { ToastHost } from './components/ToastHost'
import { migrateLegacy } from './lib/storage'
import { showToast } from './lib/toast'
import { HomePage } from './pages/HomePage'
import { haptic } from './lib/toast'

type Tab = 'for-you' | 'best' | 'profile'

const PATH_FOR_TAB: Record<Tab, string> = {
  'for-you': '/',
  best: '/terbaik',
  profile: '/kamu',
}

const TAB_FOR_PATH: Record<string, Tab> = {
  '/': 'for-you',
  '/terbaik': 'best',
  '/kamu': 'profile',
}

const PAGE_TITLES: Record<Tab, string> = {
  'for-you': 'Untukmu — Side Two',
  best: '500 Album Terbaik — Side Two',
  profile: 'Selera — Side Two',
}

function currentPath(): string {
  const path = window.location.pathname
  if (TAB_FOR_PATH[path]) return path
  window.history.replaceState({}, '', '/')
  return '/'
}

export default function App() {
  const [path, setPath] = useState(() => currentPath())
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    migrateLegacy()
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      const next = window.location.pathname
      if (TAB_FOR_PATH[next]) {
        setPath(next)
      } else {
        window.history.replaceState({}, '', '/')
        setPath('/')
      }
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

  const active = TAB_FOR_PATH[path] ?? 'for-you'

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#f7f5f0')
    document.title = PAGE_TITLES[active]
  }, [active])

  const navigate = useCallback((tab: Tab) => {
    const next = PATH_FOR_TAB[tab]
    if (window.location.pathname !== next) window.history.pushState({}, '', next)
    setPath(next)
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
          Kamu sedang offline. Katalog tersimpan tetap bisa dibuka.
        </div>
      )}
      <HomePage tab={active} onTab={navigate} />
      <ToastHost />
    </div>
  )
}