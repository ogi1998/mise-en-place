'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const HeaderSlotContext = createContext<HTMLElement | null>(null)

/**
 * Puts a page's own buttons in the page header. A module's Settings tab is not one of them: it comes from
 * `settings` in config/navigation.ts.
 *
 *   <HeaderActions><Button ...>New event</Button></HeaderActions>
 */
export default function HeaderActions({ children }: { children: ReactNode }) {
  const slot = useContext(HeaderSlotContext)
  return slot ? createPortal(children, slot) : null
}
