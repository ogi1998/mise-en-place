'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const HeaderSlotContext = createContext<HTMLElement | null>(null)

/**
 * Puts a page's own buttons in the page header, e.g. the module's settings (#50).
 *
 *   <HeaderActions><IconButton label="Voucher settings" ... /></HeaderActions>
 */
export default function HeaderActions({ children }: { children: ReactNode }) {
  const slot = useContext(HeaderSlotContext)
  return slot ? createPortal(children, slot) : null
}
