'use client'

import Link from 'next/link'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { plural } from '@/lib/plural'
import { eventGuests, type EventOfDay } from '@/services/bookings/guest-limit'

/** Guests of the day's restaurant events by arrival time. They have no table, so they are above the tables until #75. */
export default function EventGuests({ events }: { events: EventOfDay[] | null }) {
  const display = useDisplay()
  if (!events) return <p role="alert" className="px-6 py-3 text-ui text-risk">The guests of this day’s events could not be loaded. Please reload the page.</p>

  return events.filter(({ signups }) => signups.length > 0).map((event) => {
    const arrivals = [...new Set(event.signups.map(({ arrival }) => arrival))]
    return (
      <section key={event.id} aria-label={event.name} className="border-b border-line bg-info-bg px-6 py-3 text-ui text-ink">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <Link href={`/events?open=${event.id}`} className="font-semibold underline underline-offset-2">{event.name}</Link>
          <span className="text-muted">{plural(eventGuests([event]), 'guest')}</span>
        </p>
        <dl className="mt-1.5 space-y-1">
          {arrivals.map((arrival) => {
            const signups = event.signups.filter((signup) => signup.arrival === arrival)
            return (
              <div key={arrival} className="flex gap-3">
                <dt className="w-32 shrink-0 text-muted tabular-nums">{arrival && display.time(arrival)} · {plural(signups.reduce((sum, { places }) => sum + places, 0), 'guest')}</dt>
                <dd className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5">
                  {signups.map(({ id, name, places, isPaid }) => <span key={id}>{name} <span className="text-muted tabular-nums">({places}{!isPaid && ', not paid'})</span></span>)}
                </dd>
              </div>
            )
          })}
        </dl>
      </section>
    )
  })
}
