'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

type ToastOptions = {
  message: string
  /** Shows an Undo button. The toast closes when it is pressed. */
  onUndo?: () => void
}

type ActiveToast = ToastOptions & { id: number }

const DURATION_MS = 4000
const UNDO_DURATION_MS = 8000

const ToastContext = createContext<((toast: ToastOptions) => void) | null>(null)

/** const toast = useToast(); toast({ message: 'Booking cancelled', onUndo: restore }) */
export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast must be used inside <ToastProvider>')
  return show
}

/** Shows one message at a time; a new one replaces the old, so Undo always means the last action. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null)
  const nextId = useRef(0)

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1
    setToast({ ...options, id: nextId.current })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.onUndo ? UNDO_DURATION_MS : DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast])

  function undo() {
    toast?.onUndo?.()
    setToast(null)
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-[100] flex justify-center">
        {toast && (
          <div key={toast.id} className="pointer-events-auto flex min-h-11 items-center gap-1 rounded-control bg-tip py-1 pr-1 pl-4 text-ui text-on-tip shadow-xl">
            <span className="mr-2">{toast.message}</span>
            {toast.onUndo && (
              <button type="button" onClick={undo} className="h-9 cursor-pointer rounded-field px-3 font-semibold underline underline-offset-2">
                Undo
              </button>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="inline-flex size-9 cursor-pointer items-center justify-center rounded-field opacity-60 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
