import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useOverlayBack } from '../lib/useBack'
import { IconClose } from './Icons'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  labelledBy?: string
}

export function Sheet({ title, onClose, children, footer, labelledBy = 'sheet-title' }: Props) {
  const sheetRef = useRef<HTMLElement>(null)
  const requestClose = useOverlayBack(true, onClose)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    sheetRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [requestClose])

  return createPortal(
    <div className="sheet-backdrop" role="presentation" onClick={requestClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={sheetRef}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-top">
          <h2 className="sheet-title" id={labelledBy}>
            {title}
          </h2>
          <button className="icon-btn sheet-close" type="button" onClick={requestClose} aria-label="Close">
            <IconClose size={17} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-footer">{footer}</div> : null}
      </section>
    </div>,
    document.body,
  )
}