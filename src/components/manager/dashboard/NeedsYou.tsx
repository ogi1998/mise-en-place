'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BellRing } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import AnswerButtons from '@/components/manager/requests/AnswerButtons'
import { useRequests } from '@/components/manager/requests/Requests'
import { Figure, Tile } from '@/components/manager/ui/Tile'
import { Chip } from '@/components/ui/Chip'
import { useBookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { bookingArea } from '@/lib/bookings'
import { dateOf } from '@/lib/dates'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import { startsText, waitingText } from '@/lib/requests'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageName } from '@/services/manager/bookings/package'

const SHOWN = 3

/** The requests whose visit comes first, with the answer right here. */
export default function NeedsYou() {
  const display = useDisplay()
  const router = useRouter()
  const { requests, now } = useRequests()
  // The other tiles come from the server.
  const { act, dialog } = useBookingChanges(() => router.refresh())
  const today = dateOf(new Date(now))

  return (
    // The rest are on the Timetable, on their days; the earliest comes first here and there (#147).
    <Tile title="Needs you" icon={BellRing} link={{ href: requests[0] ? `/timetable?date=${requests[0].booking_date}` : '/timetable', label: requests.length > SHOWN ? `All ${requests.length} on the Timetable` : 'Timetable' }}>
      {requests.length === 0 && <p className="border-t border-line pt-3.5 text-ui text-muted">Nothing is waiting for you.</p>}
      <ul>
        {requests.slice(0, SHOWN).map((request) => (
          <li key={request.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-line py-3">
            <Link href={openPath('/timetable', request.id, now, request.booking_date)} className="min-w-0 flex-[1_1_180px] rounded-chip hover:underline focus-visible:outline-2 focus-visible:outline-accent">
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                {bookingGuestName(request)}
                {request.booking_date === today && <Chip tone="risk">Today, {startsText(request.start_time, now)}</Chip>}
              </span>
              <span className="mt-0.5 block text-label text-muted tabular-nums">
                {[display.date(request.start_time, { weekday: 'short', year: false }), display.time(request.start_time), plural(request.party_size, 'guest'), bookingArea({ ...request, service_areas: null }), packageName(request)].filter(Boolean).join(' · ')}
              </span>
              <span className="block text-label text-quiet">{waitingText(request.created_at, now)}</span>
            </Link>
            <AnswerButtons request={request} act={act} />
          </li>
        ))}
      </ul>
      {dialog}
    </Tile>
  )
}

/** Every open request from today on, not only today's. */
export function OpenRequestsFigure() {
  return <Figure label="Waiting for your answer" value={useRequests().requests.length} note="All days from today on" />
}
