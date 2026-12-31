import { useEffect, useRef } from 'react'
import { useOverlayBack } from '../lib/useBack'

type Props = {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  onCancel,
}: Props) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  const requestCancel = useOverlayBack(true, onCancel)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    confirmRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') requestCancel()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [requestCancel])

  return (
    <div className="confirm-backdrop" role="presentation" onClick={requestCancel}>
      <section
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={message ? 'confirm-message' : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="confirm-title" id="confirm-title">
          {title}
        </h2>
        {message ? (
          <p className="confirm-message" id="confirm-message">
            {message}
          </p>
        ) : null}
        <div className="confirm-actions">
          <button className="btn btn-secondary" type="button" onClick={requestCancel}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            type="button"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}