import { useCallback, useEffect, useRef, useState } from 'react'

type HistoryState = { sideTwoOverlay?: string } | null

/**
 * Menutup overlay lebih dulu saat tombol kembali Android ditekan.
 * Overlay yang terbuka mendorong satu entri history bertanda; back menutupnya
 * tanpa meninggalkan halaman. Overlay bertumpuk tertutup dari yang paling atas.
 * Token stabil per instance + run id agar aman di StrictMode (tidak mendorong ganda).
 */
export function useOverlayBack(open: boolean, onClose: () => void): () => void {
  const onCloseRef = useRef(onClose)
  const runRef = useRef(0)
  const [token] = useState(
    () => `side-two-overlay-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  )

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const runId = runRef.current + 1
    runRef.current = runId
    const base = (window.history.state ?? {}) as Record<string, unknown>
    if (base.sideTwoOverlay !== token) {
      window.history.pushState({ ...base, sideTwoOverlay: token }, '')
    }
    let closedByPop = false

    const handlePop = (event: PopStateEvent) => {
      const state = event.state as HistoryState
      if (state?.sideTwoOverlay === token) return
      closedByPop = true
      onCloseRef.current()
    }
    window.addEventListener('popstate', handlePop)
    return () => {
      window.removeEventListener('popstate', handlePop)
      if (closedByPop) return
      // Tunda agar aman terhadap StrictMode (effect dijalankan ulang) dan overlay bertumpuk.
      window.setTimeout(() => {
        if (runRef.current !== runId) return
        const current = window.history.state as HistoryState
        if (current?.sideTwoOverlay === token) {
          window.history.back()
        }
      }, 0)
    }
  }, [open, token])

  return useCallback(() => {
    const current = window.history.state as HistoryState
    if (current?.sideTwoOverlay === token) {
      window.history.back()
    } else {
      onCloseRef.current()
    }
  }, [token])
}
