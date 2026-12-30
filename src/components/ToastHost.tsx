import { useEffect, useRef, useState } from 'react'
import type { ToastOptions } from '../lib/toast'

type ToastItem = { id: number; message: string } & ToastOptions

export function ToastHost() {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    function handleToast(event: Event) {
      const detail = (event as CustomEvent<ToastOptions & { message?: string }>).detail
      if (!detail?.message) return
      if (timerRef.current) window.clearTimeout(timerRef.current)
      setToast({ id: Date.now(), message: detail.message, actionLabel: detail.actionLabel, onAction: detail.onAction })
      timerRef.current = window.setTimeout(() => setToast(null), detail.actionLabel ? 5000 : 2200)
    }
    window.addEventListener('side-two:toast', handleToast)
    return () => {
      window.removeEventListener('side-two:toast', handleToast)
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  return (
    <div className="toast-host" aria-live="polite" aria-atomic="true">
      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              className="toast-action"
              type="button"
              onClick={() => {
                const action = toast.onAction
                setToast(null)
                action?.()
              }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
