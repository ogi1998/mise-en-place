'use client'

import Link from 'next/link'
import { Clock, Sparkles } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import LimitStepper from '@/components/manager/ui/LimitStepper'
import { STATUS } from '@/components/manager/ui/status'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import { bookingActions, dayFill, guestsOf, holdsPlace } from '@/lib/bookings'
import { plural } from '@/lib/plural'
import { eventGuests, limitOf, type DayLimit } from '@/services/bookings/guest-limit'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { busiestAt, clock, DAY_AREA_LABELS, dayNote, type DayArea, type Range } from '@/services/manager/timetable/day'
import type { Day } from '@/services/manager/timetable/queries'
import type { TimetableBooking } from '@/services/manager/timetable/types'

type Props = {
  day: Day
  /** In the areas shown, in the order of the list */
  listed: TimetableBooking[]
  areaOf: (booking: TimetableBooking) => DayArea
  isFiltered: boolean
  range: Range
  today: string
  selectedId: string | null
  onOpen: (booking: TimetableBooking) => void
  onUndo: (booking: TimetableBooking) => void
  /** null = use the standard again */
  onLimit: (limit: DayLimit, own: number | null) => void
}

const CHIP = { ok: 'ok', wait: 'wait', risk: 'risk' } as const
const BAR = { ok: 'bg-ok-edge', wait: 'bg-wait-edge', risk: 'bg-risk' }

/** The day beside the timeline: hours, guests against the limit, and everyone who booked. */
export default function DayPanel({ day, listed, areaOf, isFiltered, range, today, selectedId, onOpen, onUndo, onLimit }: Props) {
  const display = useDisplay()
  const { date, hours, limit } = day
  const bookings = day.bookings ?? []
  const note = hours && dayNote(hours, (time) => display.time(time))
  const active = listed.filter(({ status }) => holdsPlace(status))
  const fromEvents = eventGuests(day.eventGuests ?? [])
  const guests = guestsOf(bookings) + fromEvents
  const busiest = busiestAt(bookings, range)

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-label text-quiet">{date === today ? 'Today' : display.date(date, { weekday: 'long', year: false }).split(/[ ,]/)[0]}</p>
        <h2 className="mt-0.5 text-[22px] leading-tight font-semibold tracking-tight text-ink">{display.date(date, { month: 'long' })}</h2>
        <p className="mt-1.5 text-ui text-muted tabular-nums">{plural(active.length, 'booking')} · {plural(guestsOf(active), 'guest')}{isFiltered && ' in the areas shown'}</p>
        {hours && hours.services.length > 0 && (
          <p className="mt-1 flex items-center gap-1.5 text-ui text-muted tabular-nums"><Clock size={14} aria-hidden /> Open {hours.services.map(({ from, to }) => `${display.time(from)}–${display.time(to)}`).join(', ')}</p>
        )}
        {note && <p className={cn('mt-2 rounded-control px-3 py-2 text-ui', note.isClosed ? 'bg-risk-bg text-risk' : 'bg-wait-bg text-wait')}>{note.text}</p>}
        {day.events.map(({ id, name, time_start, time_end }) => (
          <p key={id} className="mt-2 flex items-baseline gap-1.5 text-ui text-muted tabular-nums">
            <Sparkles size={14} aria-hidden className="shrink-0 self-center" />
            <Link href={`/events?open=${id}`} className="min-w-0 truncate rounded-chip font-medium text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-accent">{name}</Link>
            {time_start && time_end && `${display.time(time_start)}–${display.time(time_end)}`}
          </p>
        ))}
      </header>

      {limit && limit.date === date && <Guests guests={guests} fromEvents={fromEvents} limit={limit} isPast={date < today} busiest={busiest && `Busiest at ${display.time(clock(busiest.at))}: ${busiest.guests} at the tables`} onLimit={onLimit} />}

      {listed.length === 0 ? (
        <p className="rounded-card border border-dashed border-line-strong px-3 py-6 text-center text-ui text-muted">{bookings.length ? 'No bookings in the areas shown.' : 'No bookings on this day.'}</p>
      ) : (
        <ul aria-label="Bookings of the day" className="flex flex-col gap-1.5">
          {listed.map((booking) => {
            const { label, tone } = STATUS[booking.status]
            const counts = holdsPlace(booking.status)
            return (
              <li key={booking.id} className={cn('rounded-control bg-surface', booking.id === selectedId && 'outline-2 outline-ink')}>
                <button type="button" onClick={() => onOpen(booking)} className={cn('grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-control px-3 py-2.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent', !counts && 'opacity-60')}>
                  <span className="min-w-11 text-ui text-muted tabular-nums">{display.time(booking.start_time)}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-ui font-semibold text-ink">{bookingGuestName(booking)}</span>
                    <span className="block truncate text-label text-muted tabular-nums">{[plural(booking.party_size, 'guest'), DAY_AREA_LABELS[areaOf(booking)], booking.table_note].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Chip tone={tone}>{label}</Chip>
                </button>
                {!counts && (
                  <div className="flex items-center justify-between gap-3 px-3 pb-2.5 text-label text-quiet">
                    <p>{label}. These guests don’t count towards the day’s max.</p>
                    {bookingActions(booking).includes('undo') && <Button onClick={() => onUndo(booking)}>Undo</Button>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

type GuestsProps = { guests: number; fromEvents: number; limit: DayLimit; isPast: boolean; busiest: string | null; onLimit: Props['onLimit'] }

/** Always the whole day: the areas shown don't change it. */
function Guests({ guests, fromEvents, limit, isPast, busiest, onLimit }: GuestsProps) {
  const max = limitOf(limit)
  const { tone, over } = dayFill(guests, max)
  return (
    <section aria-label="Guests and limit" className="flex flex-col gap-3 rounded-card bg-surface px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-ui text-muted tabular-nums"><span className="text-xl font-semibold tracking-tight text-ink">{guests}</span> of {max} guests</p>
        <Chip tone={CHIP[tone]}>{over > 0 ? `${over} over the max` : guests === max ? 'Full' : `${plural(max - guests, 'place')} left`}</Chip>
      </div>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-control"><span className={cn('block h-full rounded-full', BAR[tone])} style={{ width: `${max ? Math.min(100, (guests / max) * 100) : 100}%` }} /></span>
      <p className="text-label text-quiet tabular-nums">{[busiest ?? 'No tables booked yet', fromEvents > 0 && `${plural(fromEvents, 'guest')} at events`].filter(Boolean).join(' · ')}</p>
      {!isPast && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
          <span className="text-label text-muted">Max guests</span>
          <LimitStepper key={limit.date} compact label="Max guests for this day" value={max} min={0} step={1} onChange={(own) => onLimit(limit, own)} />
          {limit.own === null
            ? <span className="text-label text-quiet">Standard</span>
            : <button type="button" title={`Set for this day. The standard is ${limit.standard}.`} onClick={() => onLimit(limit, null)} className="cursor-pointer rounded-chip text-label font-medium text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-accent">Use the standard ({limit.standard})</button>}
        </div>
      )}
    </section>
  )
}
