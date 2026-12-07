'use client'

import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react'

/**
 * Drives a native <dialog> from an `open` prop. The browser then handles the focus trap, the inert page behind it
 * and giving focus back. Esc and a click on the backdrop call onClose.
 */
export function useModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return {
    ref,
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      // A file input inside the dialog also fires "cancel".
      if (event.target !== event.currentTarget) return
      event.preventDefault()
      onClose()
    },
    // The browser may close it without a cancelable event (second Esc); keep the parent in step.
    // React also passes on the "close" of a dialog inside this one, e.g. a question in a panel.
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => {
      if (open && event.target === event.currentTarget) onClose()
    },
    onMouseDown: (event: MouseEvent<HTMLDialogElement>) => {
      if (event.target === event.currentTarget) onClose()
    },
  }
}
