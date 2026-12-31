import { useCallback, useEffect, useRef } from 'react'

type HistoryState = { sideTwoOverlay?: string } | null

/**
 * Menutup overlay lebih dulu saat tombol kembali Android ditekan.
 * Overlay yang terbuka mendorong satu entri history bertanda; back menutupnya
 * tanpa meninggalkan halaman. Overlay bertumpuk tertutup dari yang paling atas.
 */
export function useOverlayBack(open: boolean, onClose: () => void): () => void {
  const onCloseRef = useRef(onClose)
  const tokenRef = useRef<string | null>(null)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const token = `side-two-overlay-${Date.now()}-${Math.random().toString(36).slice(2)}`
    tokenRef.current = token
    const base = (window.history.state ?? {}) as Record<string, unknown>
    window.history.pushState({ ...base, sideTwoOverlay: token }, '')

    const handlePop = (event: PopStateEvent) => {
      const state = event.state as HistoryState
      if (state?.sideTwoOverlay === token) return
      tokenRef.current = null
      onCloseRef.current()
    }
    window.addEventListener('popstate', handlePop)
    return () => {
      window.removeEventListener('popstate', handlePop)
      if (tokenRef.current !== token) return
      // Tunda agar aman terhadap StrictMode (effect dijalankan ulang) dan overlay bertumpuk.
      window.setTimeout(() => {
        if (tokenRef.current !== token) return
        const current = window.history.state as HistoryState
        if (current?.sideTwoOverlay === token) {
          tokenRef.current = null
          window.history.back()
        }
      }, 0)
    }
  }, [open])

  return useCallback(() => {
    const current = window.history.state as HistoryState
    if (tokenRef.current && current?.sideTwoOverlay === tokenRef.current) {
      window.history.back()
    } else {
      onCloseRef.current()
    }
  }, [])
}
