import { BrandMark } from './Brand'

type Props = {
  message: string
  onUndo?: () => void
}

export function UndoToast({ message, onUndo }: Props) {
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-icon" aria-hidden="true">
        <BrandMark />
      </span>
      <span className="toast-content">
        <span className="toast-app">Side Two</span>
        <span className="toast-message">{message}</span>
      </span>
      {onUndo ? (
        <button className="toast-undo" type="button" onClick={onUndo}>
          Undo
        </button>
      ) : null}
    </div>
  )
}
