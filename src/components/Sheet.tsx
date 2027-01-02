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
  panelClassName?: string
}

export function Sheet({ title, onClose, children, footer, labelledBy = 'sheet-title', panelClassName }: Props) {
  const sheetRef = useRef<HTMLElement>(null)
  const requestClose = useOverlayBack(true, onClose)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    sheetRef.current?.focus({ preventScroll: true })
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        requestClose()
        return
      }
      if (event.key !== 'Tab') return
      const root = sheetRef.current
      if (!root) return
      const focusables = [
        ...root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => element.offsetParent !== null || element === document.activeElement)
      if (focusables.length === 0) {
        event.preventDefault()
        root.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || active === root || !root.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
      if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true })
    }
  }, [requestClose])

  return createPortal(
    <div className="sheet-backdrop" role="presentation" onClick={requestClose}>
      <section
        className={`sheet${panelClassName ? ` ${panelClassName}` : ''}`}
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