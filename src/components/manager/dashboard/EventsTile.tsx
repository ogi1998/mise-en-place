'use client'

import { Sparkles } from 'lucide-react'
import EventStatusChip from '@/components/manager/events/EventStatusChip'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Meter, Tile, TileRow } from '@/components/manager/ui/Tile'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import { eventStatus, upcomingSummary } from '@/services/manager/events/status'
import type { EventWithTotals } from '@/services/manager/events/types'

const LINK = { href: '/events', label: 'All events' }

/** events is null when they could not be loaded. */
export default function EventsTile({ events, openedAt }: { events: EventWithTotals[] | null; openedAt: number }) {
  const display = useDisplay()
  if (!events) return <Tile title="Upcoming events" icon={Sparkles} link={LINK}><p role="alert" className="text-ui text-risk">Events could not be loaded.</p></Tile>

  const now = new Date(openedAt)
  const { upcoming, taken, waiting, capacity } = upcomingSummary(events, now)

  return (
    <Tile title="Upcoming events" icon={Sparkles} link={LINK}>
      <div className="flex flex-col gap-2.5">
        <p className="text-[34px] leading-none font-semibold tracking-tight text-ink tabular-nums">
          {upcoming.length} <span className="text-base font-medium tracking-normal text-quiet">upcoming {upcoming.length === 1 ? 'event' : 'events'}</span>
        </p>
        {capacity !== null && <Meter value={taken} max={capacity} />}
        <p className="text-label text-quiet tabular-nums">
          {capacity !== null ? `${taken} of ${plural(capacity, 'place')} taken` : `${plural(taken, 'place')} taken`} · {waiting} on the waiting list
        </p>
      </div>
      <div>
        {upcoming.slice(0, 3).map((event) => (
          <TileRow
            key={event.id}
            href={openPath('/events', event.id, openedAt)}
            when={event.date && display.date(event.date, { year: false })}
            name={event.name}
            detail={[
              event.time_start && display.time(event.time_start),
              event.capacity !== null ? `${event.taken} of ${event.capacity} taken` : `${event.taken} taken`,
              event.waiting > 0 && `${event.waiting} waiting`,
            ].filter(Boolean).join(' · ')}
            chip={<EventStatusChip status={eventStatus(event, now)} />}
          />
        ))}
      </div>
    </Tile>
  )
}
