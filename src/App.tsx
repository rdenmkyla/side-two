import { useCallback, useEffect, useState } from 'react'
import { ToastHost } from './components/ToastHost'
import { migrateLegacy } from './lib/storage'
import { showToast } from './lib/toast'
import { HomePage } from './pages/HomePage'

function normalizePath(): string {
  if (window.location.pathname !== '/') {
    window.history.replaceState({}, '', '/')
  }
  return '/'
}

export default function App() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    normalizePath()
    migrateLegacy()
    document.title = 'Side Two — Album hari ini'
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      normalizePath()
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

  return (
    <div className="app-shell" data-page="home">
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
          Kamu sedang offline. Album yang tersimpan tetap bisa dibuka.
        </div>
      )}
      <HomePage />
      <ToastHost />
    </div>
  )
}