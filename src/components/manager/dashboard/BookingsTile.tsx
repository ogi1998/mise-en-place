'use client'

import { CalendarClock, CalendarDays } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Tile, TileRow } from '@/components/manager/ui/Tile'
import { Chip, type ChipTone } from '@/components/ui/Chip'
import { dateOf } from '@/lib/dates'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import type { BookingWithJoins } from '@/services/manager/dashboard/types'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { formatBookingNumber } from '@/services/manager/dashboard/utils'

// Cancelled bookings and no-shows are not listed on Home.
const STATUS: Record<string, { label: string; tone: ChipTone }> = {
  pending: { label: 'Pending', tone: 'wait' },
  confirmed: { label: 'Confirmed', tone: 'ok' },
  seated: { label: 'Seated', tone: 'seat' },
  completed: { label: 'Completed', tone: 'neutral' },
}

const TILES = {
  today: { title: 'Today’s bookings', icon: CalendarClock, link: { href: '/timetable', label: 'Timetable' }, empty: 'No bookings today.' },
  next: { title: 'Next 5 days', icon: CalendarDays, link: { href: '/bookings', label: 'All bookings' }, empty: 'No bookings in the next 5 days.' },
}

type Props = { which: keyof typeof TILES; bookings: BookingWithJoins[]; openedAt: number }

export default function BookingsTile({ which, bookings, openedAt }: Props) {
  const display = useDisplay()
  const { empty, ...tile } = TILES[which]

  return (
    <Tile {...tile}>
      {bookings.length === 0 && <p className="border-t border-line pt-3.5 text-ui text-muted">{empty}</p>}
      <div>
        {bookings.map((booking) => {
          const start = display.time(booking.start_time)
          const status = STATUS[booking.status]
          return (
            <TileRow
              key={booking.id}
              href={openPath('/timetable', booking.id, openedAt, dateOf(booking.start_time))}
              when={which === 'today' ? start : display.date(booking.start_time, { year: false })}
              name={bookingGuestName(booking)}
              detail={[
                which === 'today' ? `until ${display.time(booking.end_time)}` : start,
                plural(booking.party_size, 'guest'),
                booking.service_areas?.name,
                formatBookingNumber(booking.booking_number),
              ].filter(Boolean).join(' · ')}
              chip={status && <Chip tone={status.tone}>{status.label}</Chip>}
            />
          )
        })}
      </div>
    </Tile>
  )
}
