import { useEffect, useRef, useState } from 'react'

type ToastItem = { id: number; message: string }

export function ToastHost() {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    function handleToast(event: Event) {
      const detail = (event as CustomEvent<{ message?: string }>).detail
      if (!detail?.message) return
      if (timerRef.current) window.clearTimeout(timerRef.current)
      setToast({ id: Date.now(), message: detail.message })
      timerRef.current = window.setTimeout(() => setToast(null), 2200)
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
          {toast.message}
        </div>
      )}
    </div>
  )
}
