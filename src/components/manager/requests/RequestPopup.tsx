'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { BellRing, X } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import IconButton from '@/components/ui/IconButton'
import { dateOf } from '@/lib/dates'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { useRequests } from './Requests'

/** On every staff page when a request comes in. Stays until it is closed or everything new is answered, on any device. */
export default function RequestPopup() {
  const display = useDisplay()
  const { fresh, now, markSeen } = useRequests()
  // There staff are looking at the list already; new ones appear in it.
  const isInList = useSearchParams().get('view') === 'requests'
  const hasFresh = fresh.length > 0
  useEffect(() => {
    if (isInList && hasFresh) markSeen()
  }, [isInList, hasFresh, markSeen])

  const [request] = fresh
  const isToday = request?.booking_date === dateOf(new Date(now))

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 top-28 z-[90] flex justify-end md:top-16">
      {hasFresh && !isInList && (
        <section aria-label="New request" className="pointer-events-auto w-full max-w-[360px] rounded-card border border-line-strong bg-panel p-4 text-ink shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-wait-bg text-wait"><BellRing size={18} aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold">{fresh.length === 1 ? 'New request' : `${fresh.length} new requests`}</p>
              {fresh.length === 1 ? (
                <p className="mt-0.5 text-ui break-words text-muted">
                  <span className="font-medium text-ink">{bookingGuestName(request)}</span>, {isToday ? 'today' : display.date(request.start_time, { weekday: 'short', year: false })} {display.time(request.start_time)}, {plural(request.party_size, 'guest')}
                </p>
              ) : <p className="mt-0.5 text-ui text-muted">Guests are waiting for your answer.</p>}
            </div>
            <IconButton label="Close" onClick={markSeen} className="-mt-2 -mr-2"><X size={16} /></IconButton>
          </div>
          <Link
            href={fresh.length === 1 ? openPath('/bookings', request.id, now, request.booking_date) : '/bookings?view=requests'}
            onClick={markSeen}
            className="mt-3 flex h-10 items-center justify-center rounded-field bg-primary px-3 text-ui font-medium text-on-primary hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {fresh.length === 1 ? 'Open request' : 'See requests'}
          </Link>
        </section>
      )}
    </div>
  )
}
