import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'info'
export type ShowToast = (text: string, kind?: ToastKind) => void

export const ToastContext = createContext<ShowToast>(() => {})

/** Shows a short message in the corner that disappears on its own. */
export function useToast(): ShowToast {
  return useContext(ToastContext)
}
