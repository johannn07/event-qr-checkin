import { useCallback, useRef, useState } from 'react'
import ConfirmDialog, { type ConfirmOptions } from '../components/ConfirmDialog'

/**
 * Styled replacement for window.confirm built on the native <dialog>:
 * focus moves inside, Tab stays inside, Escape closes, and focus returns to the button that opened it.
 *
 *   const [confirm, confirmDialog] = useConfirm()
 *   if (!(await confirm({ title: "Cancel Ana's registration?", confirmLabel: 'Cancel registration', danger: true }))) return
 *   ...
 *   return <>{...}{confirmDialog}</>
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirm = useCallback((next: ConfirmOptions) => new Promise<boolean>((resolve) => {
    resolver.current = resolve
    setOptions(next)
  }), [])

  const close = useCallback((ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setOptions(null)
  }, [])

  return [confirm, <ConfirmDialog key="confirm-dialog" options={options} onClose={close} />] as const
}

