'use client'

import { useId, type ReactNode } from 'react'
import Button from './Button'
import { useModalDialog } from './useModalDialog'

type Props = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  children?: ReactNode
  /** Name the action ("Cancel booking"), not "OK". */
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  /** While saving: both buttons are disabled. */
  busy?: boolean
  /** Something in the dialog has to be filled in first. */
  confirmDisabled?: boolean
}

export default function ConfirmDialog({
  open, onClose, onConfirm, title, children, confirmLabel, cancelLabel = 'Cancel', danger, busy = false, confirmDisabled = false,
}: Props) {
  const titleId = useId()
  const dialog = useModalDialog(open, () => { if (!busy) onClose() })

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-card border border-line-strong bg-panel text-ink shadow-2xl backdrop:bg-black/40"
    >
      {open && (
        <div className="p-5">
          <h2 id={titleId} className="text-heading font-semibold tracking-tight">{title}</h2>
          {children && <div className="mt-2 text-ui text-muted">{children}</div>}
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={onClose} disabled={busy}>{cancelLabel}</Button>
            <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy || confirmDisabled}>{confirmLabel}</Button>
          </div>
        </div>
      )}
    </dialog>
  )
}
