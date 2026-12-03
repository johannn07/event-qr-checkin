import { useCallback, useState, type ReactNode } from 'react'
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react'
import { ToastContext, type ToastKind } from '../toast'
import '../styles/staff.css'

type Toast = { id: number; kind: ToastKind; text: string }

const ICONS = { success: CheckCircle, error: WarningCircle, info: Info }
const DURATION = 4000

let nextId = 1

/** Holds the toast stack; wrap the app once in main.tsx and call useToast() anywhere below it. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const show = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = nextId++
    setToasts((list) => [...list.slice(-2), { id, kind, text }]) // at most 3 on screen
    setTimeout(() => dismiss(id), kind === 'error' ? DURATION * 2 : DURATION)
  }, [dismiss])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = ICONS[t.kind]
          return (
            <div key={t.id} className={`toast toast-${t.kind}`}>
              <Icon size={20} weight="fill" aria-hidden="true" />
              <span>{t.text}</span>
              <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
