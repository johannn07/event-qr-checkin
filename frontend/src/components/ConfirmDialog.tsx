import { useEffect, useRef } from 'react'
import { WarningCircle } from '@phosphor-icons/react'

export type ConfirmOptions = {
  title: string
  body?: string
  /** Names the action, e.g. "Cancel registration", never just "OK" */
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
}

/** Rendered by useConfirm(); see hooks/useConfirm.tsx. */
export default function ConfirmDialog({ options, onClose }: { options: ConfirmOptions | null; onClose: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (options && !dialog.open) {
      opener.current = document.activeElement as HTMLElement | null
      dialog.showModal()
    } else if (!options && dialog.open) {
      dialog.close()
      opener.current?.focus()
    }
  }, [options])

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby={options?.body ? 'confirm-body' : undefined}
      onCancel={(e) => {
        e.preventDefault() // Escape: close through React state so the promise resolves
        onClose(false)
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(false) // click on the backdrop
      }}
    >
      {options && (
        <div className="confirm-inner">
          <span className={`confirm-icon${options.danger ? ' danger' : ''}`} aria-hidden="true">
            <WarningCircle size={22} weight="bold" />
          </span>
          <div className="confirm-text">
            <h2 id="confirm-title">{options.title}</h2>
            {options.body && <p id="confirm-body" className="muted">{options.body}</p>}
          </div>
          <div className="confirm-actions">
            {/* the safe choice gets focus first, so Enter never destroys anything by accident */}
            <button type="button" className="button-secondary" autoFocus onClick={() => onClose(false)}>
              {options.cancelLabel ?? 'Keep it'}
            </button>
            <button type="button" className={options.danger ? 'button-danger' : undefined} onClick={() => onClose(true)}>
              {options.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
