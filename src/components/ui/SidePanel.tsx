'use client'

import { useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import IconButton from './IconButton'
import { useModalDialog } from './useModalDialog'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Buttons that stay visible at the bottom. */
  footer?: ReactNode
}

/** Panel on the right for details and forms; full width on phones. */
export default function SidePanel({ open, onClose, title, children, footer }: Props) {
  const titleId = useId()
  const dialog = useModalDialog(open, onClose)

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-none border-line-strong bg-panel text-ink shadow-2xl sm:border-l backdrop:bg-black/40 sm:w-[420px]"
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-line py-2 pr-2 pl-5">
            <h2 id={titleId} className="truncate text-heading font-semibold tracking-tight">{title}</h2>
            <IconButton label="Close" onClick={onClose}><X size={18} /></IconButton>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
