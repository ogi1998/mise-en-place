'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/components/ui/cn'
import { actionLabel } from '@/hooks/manager/bookings/useBookingChanges'
import { bookingActions, type BookingAction } from '@/lib/bookings'
import { plural } from '@/lib/plural'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import type { TimetableBooking } from '@/services/manager/timetable/types'

export type MenuAction = 'edit' | 'duplicate' | 'clear_table' | BookingAction

type Props = { x: number; y: number; booking: TimetableBooking; onAction: (action: MenuAction) => void; onClose: () => void }

const RISKY: MenuAction[] = ['decline', 'no_show', 'cancel']

/** Right-click on a booking (the client wants to keep it, #81). */
export default function BookingContextMenu({ x, y, booking, onAction, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const [asksToDecline, setAsksToDecline] = useState(false)

  // The browser closes it on Escape and a click elsewhere. Placed once its size is known, so it never leaves the screen.
  useEffect(() => {
    const element = menu.current
    if (!element) return
    element.showPopover()
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - element.offsetWidth - 8))}px`
    element.style.top = `${Math.max(8, Math.min(y, window.innerHeight - element.offsetHeight - 8))}px`
    element.querySelector('button')?.focus()
  }, [x, y, booking.id])

  function pick(action: MenuAction) {
    if (action === 'decline' && !asksToDecline) return setAsksToDecline(true) // final, so it asks first
    onAction(action)
    onClose()
  }

  const items: { action: MenuAction; label: string }[] = [
    { action: 'edit', label: 'Open' },
    { action: 'duplicate', label: 'Duplicate' },
    ...bookingActions(booking).map((action) => ({ action, label: action === 'decline' && asksToDecline ? 'Yes, decline' : actionLabel(action, booking) })),
    ...(booking.table_note ? [{ action: 'clear_table' as const, label: 'Remove table' }] : []),
  ]

  return (
    <div
      ref={menu}
      popover="auto"
      aria-label={`Actions for ${bookingGuestName(booking)}`}
      onToggle={(event) => { if (event.newState === 'closed') onClose() }}
      className="fixed inset-auto m-0 w-48 rounded-control border border-line-strong bg-panel p-1 text-ink shadow-xl"
    >
      <p className="border-b border-line px-3 pt-1.5 pb-2 text-ui font-semibold">
        <span className="block truncate">{bookingGuestName(booking)}</span>
        <span className="block text-label font-normal text-muted tabular-nums">{booking.booking_number} · {plural(booking.party_size, 'guest')}</span>
      </p>
      {items.map(({ action, label }) => (
        <button
          key={action}
          type="button"
          onClick={() => pick(action)}
          className={cn('flex h-9 w-full cursor-pointer items-center rounded-chip px-3 text-left text-ui hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent', RISKY.includes(action) && 'text-risk')}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
