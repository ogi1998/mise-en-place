'use client'

import { Package } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Meter } from '@/components/manager/ui/Tile'
import { Chip, type ChipTone } from '@/components/ui/Chip'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import type { EventStatus } from '@/services/manager/events/status'
import type { EventKind, EventWithTotals } from '@/services/manager/events/types'
import EventStatusChip from './EventStatusChip'

const KIND: Record<EventKind, { label: string; tone: ChipTone }> = {
  restaurant: { label: 'Restaurant event', tone: 'seat' },
  standalone: { label: 'Event on its own', tone: 'info' },
  package: { label: 'Package', tone: 'neutral' },
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Props = { event: EventWithTotals; status: EventStatus; onOpen: () => void }

export default function EventRow({ event, status, onOpen }: Props) {
  const display = useDisplay()
  const isPackage = event.kind === 'package'

  const details = isPackage
    ? [
        event.weekdays.map((day) => WEEKDAYS[day - 1]).join(', '),
        event.valid_from && event.valid_until && `${display.date(event.valid_from)} – ${display.date(event.valid_until)}`,
        event.daily_limit && `up to ${event.daily_limit} a day`,
      ]
    : [
        event.time_start && event.time_end ? `${display.time(event.time_start)}–${display.time(event.time_end)}` : 'No time yet',
        event.waiting > 0 && `${event.waiting} on the waiting list`,
      ]

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full cursor-pointer items-center gap-3.5 rounded-card bg-surface p-3 text-left transition-colors hover:bg-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="flex h-[60px] w-14 shrink-0 flex-col items-center justify-center rounded-control bg-control leading-tight">
        {event.date && (
          <>
            <span className="text-[11px] text-muted">{formatDate(event.date, 'en-GB', { weekday: 'short' })}</span>
            <span className="text-[21px] font-semibold text-ink tabular-nums">{Number(event.date.slice(8))}</span>
          </>
        )}
        {!event.date && (isPackage ? <Package size={20} className="text-muted" aria-hidden /> : <span className="text-[11px] text-muted">No date</span>)}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 text-title font-semibold tracking-tight break-words text-ink">{event.name}</span>
          <Chip tone={KIND[event.kind].tone}>{KIND[event.kind].label}</Chip>
          <EventStatusChip status={status} />
          {!event.is_public && <Chip>Private</Chip>}
        </span>
        <span className="text-label text-muted tabular-nums">{details.filter(Boolean).join(' · ')}</span>
        {!isPackage && (
          <span className="flex items-center gap-2.5">
            {event.capacity !== null && <Meter value={event.taken} max={event.capacity} className="max-w-[260px] flex-1" />}
            <span className="text-label whitespace-nowrap text-muted tabular-nums">
              {event.capacity !== null ? `${event.taken} of ${plural(event.capacity, 'place')}` : `${plural(event.taken, 'place')} taken · no limit`}
            </span>
          </span>
        )}
      </span>

      <Price event={event} />
    </button>
  )
}

function Price({ event }: { event: EventWithTotals }) {
  if (event.price_mode === 'free') return <span className="shrink-0 text-ui text-muted">Free</span>
  if (event.price_cents === null) return <span className="shrink-0 text-ui text-muted">Price to come</span>
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <span className="text-title font-semibold text-ink tabular-nums">{formatMoney(event.price_cents / 100, 'en')}</span>
      <span className="text-label text-quiet">{event.price_mode === 'menu' ? 'per menu' : 'per person'}</span>
    </span>
  )
}
