type Props = {
  message: string
  onUndo?: () => void
}

export function UndoToast({ message, onUndo }: Props) {
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-message">{message}</span>
      {onUndo ? (
        <button className="toast-undo" type="button" onClick={onUndo}>
          Undo
        </button>
      ) : null}
    </div>
  )
}