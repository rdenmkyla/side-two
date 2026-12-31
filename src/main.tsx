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
        const promote = (worker: ServiceWorker | null) => {
          if (!worker) return
          const activate = () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage({ type: 'SKIP_WAITING' })
            }
          }
          if (worker.state === 'installed') activate()
          else worker.addEventListener('statechange', activate)
        }
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
        promote(registration.installing)
        registration.addEventListener('updatefound', () => promote(registration.installing))
        const checkForUpdate = () => {
          if (navigator.onLine === false) return
          registration.update().catch(() => {})
        }
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate()
        })
        window.setInterval(checkForUpdate, 30 * 60 * 1000)
      })
      .catch(() => {
        // PWA bersifat opsional; abaikan kegagalan registrasi.
      })
  })
}
