import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        const notifyUpdate = (worker: ServiceWorker | null) => {
          if (worker && worker.state === 'installed' && navigator.serviceWorker.controller) {
            window.dispatchEvent(new Event('side-two:update-ready'))
          }
        }
        const watch = (worker: ServiceWorker | null) => {
          if (!worker) return
          if (worker.state === 'installed') notifyUpdate(worker)
          else worker.addEventListener('statechange', () => notifyUpdate(worker))
        }
        if (registration.waiting) notifyUpdate(registration.waiting)
        watch(registration.installing)
        registration.addEventListener('updatefound', () => watch(registration.installing))
        const checkForUpdate = () => {
          if (navigator.onLine === false) return
          registration.update().catch(() => {})
        }
        checkForUpdate()
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate()
        })
        window.addEventListener('focus', checkForUpdate)
        window.addEventListener('online', checkForUpdate)
        window.setInterval(checkForUpdate, 10 * 60 * 1000)
      })
      .catch(() => {
        // PWA bersifat opsional; abaikan kegagalan registrasi.
      })
  })
}
