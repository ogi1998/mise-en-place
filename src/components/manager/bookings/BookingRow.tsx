'use client'

import { bookingArea } from '@/lib/bookings'
import type { BookingListItem } from '@/services/manager/bookings/types'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageMoney, packageName } from '@/services/manager/bookings/package'
import { STATUS_LABELS, STATUS_COLORS } from '@/services/manager/bookings/utils'
import { useDisplay } from '@/components/manager/layout/Preferences'

type Props = {
  booking: BookingListItem
  onClick: () => void
}

export default function BookingRow({ booking, onClick }: Props) {
  const display = useDisplay()

  return (
    <tr
      onClick={onClick}
      className="border-b border-[#e8e4dc] last:border-0 cursor-pointer hover:bg-[#faf9f6] transition-colors"
    >
      <td className="px-4 py-3 text-xs text-[#a09880] font-mono whitespace-nowrap">
        {booking.booking_number}
      </td>
      <td className="px-4 py-3">
        <p className="text-sm font-medium text-[#1a1a18]">{bookingGuestName(booking)}</p>
        {booking.guests?.email && (
          <p className="text-xs text-[#a09880]">{booking.guests.email}</p>
        )}
        {packageName(booking) && <p className="text-xs text-[#3a3528]">{packageName(booking)} · {packageMoney(booking, (value) => display.date(value))}</p>}
      </td>
      <td className="px-4 py-3 text-sm text-[#3a3528] tabular-nums">
        {display.time(booking.start_time)}
      </td>
      <td className="px-4 py-3 text-sm text-[#3a3528]">
        {booking.party_size}
      </td>
      <td className="px-4 py-3 text-sm text-[#3a3528]">
        {bookingArea(booking) ?? '—'}
        {booking.table_note && <span className="text-[#a09880]"> · {booking.table_note}</span>}
      </td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${STATUS_COLORS[booking.status]}`}>
          {STATUS_LABELS[booking.status]}
        </span>
      </td>
    </tr>
  )
}