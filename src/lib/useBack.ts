import { useCallback, useEffect, useRef, useState } from 'react'

type HistoryState = { sideTwoOverlay?: string } | null

export function useOverlayBack(open: boolean, onClose: () => void): () => void {
  const onCloseRef = useRef(onClose)
  const runRef = useRef(0)
  const [token] = useState(() => `side-two-overlay-${Date.now()}-${Math.random().toString(36).slice(2)}`)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const runId = runRef.current + 1
    runRef.current = runId
    const base = (window.history.state ?? {}) as Record<string, unknown>
    if (base.sideTwoOverlay !== token) window.history.pushState({ ...base, sideTwoOverlay: token }, '')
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
      window.setTimeout(() => {
        if (runRef.current !== runId) return
        const current = window.history.state as HistoryState
        if (current?.sideTwoOverlay === token) window.history.back()
      }, 0)
    }
  }, [open, token])

  return useCallback(() => {
    const current = window.history.state as HistoryState
    if (current?.sideTwoOverlay === token) window.history.back()
    else onCloseRef.current()
  }, [token])
}