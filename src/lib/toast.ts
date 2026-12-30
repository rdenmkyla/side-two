export type ToastOptions = {
  actionLabel?: string
  onAction?: () => void
}

export function showToast(message: string, options?: ToastOptions): void {
  try {
    window.dispatchEvent(new CustomEvent('side-two:toast', { detail: { message, ...options } }))
  } catch {
    // abaikan
  }
}

export function haptic(pattern = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // abaikan
  }
}
